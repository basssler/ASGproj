import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderCommitteeDirectory } from "../components/committees/committee-directory.js";
import { renderCommitteeReportPage } from "../components/committees/committee-report-page.js";
import { renderBillDetail } from "../components/legislation/bill-detail.js";
import { auditLogs } from "../lib/mock/audit-logs.js";
import { bills } from "../lib/mock/bills.js";
import { billStatusEvents, findStatusEventsByBillId } from "../lib/mock/bill-status-events.js";
import { committeeReports } from "../lib/mock/committee-reports.js";
import { findMembershipBySenatorId } from "../lib/mock/committee-memberships.js";
import { findSenatorByUserId } from "../lib/mock/senators.js";
import { users } from "../lib/mock/users.js";
import {
  acceptBillForFirstReading,
  attachCommitteeReportToBill,
  completeFirstReading,
  createBillDraft,
  createCommitteeReport,
  getCommitteeReportForBill,
} from "../lib/workflow.js";

const failures = [];

function assert(condition, message) {
  if (!condition) failures.push(message);
}

function userById(userId) {
  return users.find((user) => user.id === userId);
}

function userByRole(role) {
  return users.find((user) => user.role === role);
}

function implementationText() {
  const roots = ["components", "lib", "types", "index.html", "main.js", "styles.css"];
  const files = [];
  for (const root of roots) collectFiles(root, files);
  return files.map((file) => readFileSync(file, "utf8")).join("\n");
}

function collectFiles(path, files) {
  const stats = statSync(path);
  if (stats.isFile()) {
    files.push(path);
    return;
  }
  for (const entry of readdirSync(path)) collectFiles(join(path, entry), files);
}

function acceptedBillFixture(title) {
  const senatorUser = userById("user-senator-maya");
  const senatorProfile = findSenatorByUserId(senatorUser.id);
  const membership = findMembershipBySenatorId(senatorProfile.id);
  const luisUser = userById("user-luis");
  const draft = createBillDraft({
    user: senatorUser,
    senatorProfile,
    title,
    billType: "Resolution",
    assignedCommitteeId: membership.committeeId,
    plainEnglishSummary: `${title} validation summary.`,
  });
  assert(draft.ok, `${title}: draft should be created.`);
  const accepted = acceptBillForFirstReading({
    user: luisUser,
    billId: draft.bill.id,
  });
  assert(accepted.ok, `${title}: draft should be accepted for First Reading.`);
  return accepted.bill;
}

const luisUser = userById("user-luis");
const jacksonUser = userById("user-jackson");
const publicUser = userByRole("Public Viewer");
const acceptedBill = acceptedBillFixture("Validation Committee Report Bill");
const noReportBill = acceptedBillFixture("Validation Missing Report Bill");
const otherAcceptedBill = acceptedBillFixture("Validation Wrong Attachment Bill");

assert(committeeReports.length > 0, "CommitteeReport mock entity should exist.");
assert(
  committeeReports.every((report) =>
    [
      "id",
      "billId",
      "committeeId",
      "reportTitle",
      "recommendation",
      "reportText",
      "amendmentsSummary",
      "status",
      "submittedByUserId",
      "submittedAt",
      "attachedToFirstReadingAt",
      "createdAt",
      "updatedAt",
    ].every((field) => field in report),
  ),
  "CommitteeReport mock records should include required fields.",
);

const missingRecommendation = createCommitteeReport({
  user: luisUser,
  billId: acceptedBill.id,
  reportTitle: "Invalid Report",
  recommendation: "",
  reportText: "Report text exists.",
});
assert(!missingRecommendation.ok, "Missing recommendation should block report submission.");

const missingReportText = createCommitteeReport({
  user: luisUser,
  billId: acceptedBill.id,
  reportTitle: "Invalid Report",
  recommendation: "Do Pass",
  reportText: "",
});
assert(!missingReportText.ok, "Missing report text should block report submission.");

const reportResult = createCommitteeReport({
  user: luisUser,
  billId: acceptedBill.id,
  reportTitle: "Validation Committee Report",
  recommendation: "Do Pass",
  reportText: "The committee recommends First Reading after review.",
  amendmentsSummary: "No amendments recommended.",
});
assert(reportResult.ok, "Accepted for First Reading bill should receive committee report.");
assert(reportResult.report.billId === acceptedBill.id, "Report should attach to the correct bill id.");

const wrongAttachment = attachCommitteeReportToBill({
  user: jacksonUser,
  billId: otherAcceptedBill.id,
  reportId: reportResult.report.id,
});
assert(!wrongAttachment.ok, "Report cannot attach to the wrong bill.");

const completeWithoutReport = completeFirstReading({
  user: jacksonUser,
  billId: noReportBill.id,
});
assert(!completeWithoutReport.ok, "First Reading cannot complete without committee report.");

const underReviewBill = bills.find((bill) => bill.status === "Under Chair/Pro Tempore Review");
const completeWrongStatus = completeFirstReading({
  user: jacksonUser,
  billId: underReviewBill.id,
});
assert(!completeWrongStatus.ok, "Bill not in Accepted for First Reading cannot complete First Reading.");

const attachResult = attachCommitteeReportToBill({
  user: jacksonUser,
  billId: acceptedBill.id,
  reportId: reportResult.report.id,
});
assert(attachResult.ok, "Report should attach to accepted bill.");
assert(attachResult.report.status === "attached", "Attached report status should be attached.");
assert(Boolean(attachResult.report.attachedToFirstReadingAt), "Attached report should have attached date.");

const completeResult = completeFirstReading({
  user: jacksonUser,
  billId: acceptedBill.id,
});
assert(completeResult.ok, "First Reading should complete after committee report exists.");
assert(
  completeResult.bill.status === "First Reading Completed",
  "Completing First Reading should move bill to First Reading Completed.",
);
assert(
  findStatusEventsByBillId(acceptedBill.id).some((event) => event.toStatus === "First Reading Completed"),
  "First Reading completion should create BillStatusEvent.",
);
assert(
  auditLogs.some((entry) => entry.entityId === acceptedBill.id && entry.actionType === "bill.first_reading.completed"),
  "First Reading completion should create audit-log placeholder.",
);
assert(
  auditLogs.some((entry) => entry.entityId === acceptedBill.id && entry.actionType === "committee_report.attached"),
  "Report attachment should create audit-log placeholder.",
);
assert(
  getCommitteeReportForBill(acceptedBill.id)?.id === reportResult.report.id,
  "getCommitteeReportForBill should return the report for the bill.",
);

const detailHtml = renderBillDetail({ user: luisUser, selectedBillId: acceptedBill.id });
assert(detailHtml.includes("Committee Report"), "Bill detail should display report section.");
assert(detailHtml.includes("Validation Committee Report"), "Bill detail should show report title.");
assert(detailHtml.includes("First Reading Completed"), "Bill detail should show First Reading Completed timeline/status.");

const noReportDetail = renderBillDetail({ user: luisUser, selectedBillId: noReportBill.id });
assert(
  noReportDetail.includes("No committee report has been attached yet."),
  "Bill detail should show no-report empty state.",
);

const reportPageHtml = renderCommitteeReportPage({ user: luisUser, bill: acceptedBill });
assert(reportPageHtml.includes("Committee report editing authority is pending ASG confirmation."), "Report page should show unresolved permission notice.");
assert(reportPageHtml.includes("Recommendation"), "Report page should show recommendation.");
assert(reportPageHtml.includes("Submitted date"), "Report page should show submitted date.");

const directoryHtml = renderCommitteeDirectory({ user: luisUser });
assert(directoryHtml.includes("Committee reports"), "Committee directory should include committee report count label.");
assert(directoryHtml.includes("Student Affairs Committee"), "Committee directory should still render committee names.");

const publicDetail = renderBillDetail({ user: publicUser, selectedBillId: acceptedBill.id });
assert(publicDetail.includes("Committee Report"), "Public-safe detail can show report section for public-safe completed bill.");

const text = implementationText();
for (const forbidden of ["First Read", "Reading Complete", "Ready for Vote", "Scheduled for Vote"]) {
  assert(
    !text.includes(`>${forbidden}<`) && !text.includes(`"${forbidden}"`) && !text.includes(`'${forbidden}'`),
    `Forbidden or out-of-scope status label appears: ${forbidden}`,
  );
}
for (const forbiddenAction of ["schedule-vote", "open-vote", "close-vote", "vote-session"]) {
  assert(!text.includes(forbiddenAction), `Out-of-scope agenda or voting behavior appears: ${forbiddenAction}`);
}

for (const event of billStatusEvents) {
  assert(
    event.toStatus !== "Scheduled for Vote",
    "Milestone 3 must not create Scheduled for Vote status events.",
  );
}

if (failures.length) {
  console.error("Milestone 3 validation failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Milestone 3 validation passed.");
