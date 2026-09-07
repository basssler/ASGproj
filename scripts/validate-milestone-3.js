import { renderCommitteeDirectory } from "../components/committees/committee-directory.js";
import { renderCommitteeReportPage } from "../components/committees/committee-report-page.js";
import { renderBillDetail } from "../components/legislation/bill-detail.js";
import { auditLogs } from "../lib/mock/audit-logs.js";
import { bills } from "../lib/mock/bills.js";
import { findStatusEventsByBillId } from "../lib/mock/bill-status-events.js";
import { committeeReports } from "../lib/mock/committee-reports.js";
import { findMembershipBySenatorId } from "../lib/mock/committee-memberships.js";
import { findSenatorByUserId } from "../lib/mock/senators.js";
import { users } from "../lib/mock/users.js";
import {
  acceptBillForFirstReadingByChair,
  completeFirstReading,
  createBillDraft,
  fileBillByProTempore,
  referBillToCommittee,
  scheduleFirstReading,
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

function acceptedBillFixture(title) {
  const senatorUser = userById("user-senator-maya");
  const senatorProfile = findSenatorByUserId(senatorUser.id);
  const membership = findMembershipBySenatorId(senatorProfile.id);
  const luisUser = userById("user-luis");
  const jacksonUser = userById("user-jackson");
  const draft = createBillDraft({
    user: senatorUser,
    senatorProfile,
    title,
    billType: "Resolution",
    sponsorSenatorProfileId: "senator-amara",
    plainEnglishSummary: `${title} validation summary.`,
    documentUrl: "https://example.edu/validation-first-reading",
    citationsConfirmed: true,
    undergraduateScopeConfirmed: true,
    submissionMethod: "Online platform",
  });
  assert(draft.ok, `${title}: draft should be created.`);
  const filed = fileBillByProTempore({ user: jacksonUser, billId: draft.bill.id });
  assert(filed.ok, `${title}: draft should be filed by Pro Tempore.`);
  const accepted = acceptBillForFirstReadingByChair({
    user: luisUser,
    billId: draft.bill.id,
  });
  assert(accepted.ok, `${title}: draft should be accepted by Chair for First Reading.`);
  return accepted.bill;
}

const luisUser = userById("user-luis");
const publicUser = userByRole("Public Viewer");
const acceptedBill = acceptedBillFixture("Validation First Reading Bill");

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
      "deliveredBeforeSecondReadingAt",
      "createdAt",
      "updatedAt",
    ].every((field) => field in report),
  ),
  "CommitteeReport mock records should include required fields.",
);

const completeBeforeSchedule = completeFirstReading({
  user: luisUser,
  billId: acceptedBill.id,
});
assert(!completeBeforeSchedule.ok, "First Reading cannot complete before it is scheduled.");

const scheduled = scheduleFirstReading({
  user: luisUser,
  billId: acceptedBill.id,
  meetingId: "meeting-2026-05-28",
});
assert(scheduled.ok, "Accepted bill can be scheduled for First Reading.");
assert(scheduled.bill.status === "Scheduled for First Reading", "Scheduling should move bill to Scheduled for First Reading.");

const completeResult = completeFirstReading({
  user: luisUser,
  billId: acceptedBill.id,
});
assert(completeResult.ok, "First Reading should complete without requiring a committee report.");
assert(completeResult.bill.status === "First Reading Completed", "Completing First Reading should move bill to First Reading Completed.");
assert(
  findStatusEventsByBillId(acceptedBill.id).some((event) => event.toStatus === "First Reading Completed"),
  "First Reading completion should create BillStatusEvent.",
);
assert(
  auditLogs.some((entry) => entry.entityId === acceptedBill.id && entry.actionType === "bill.first_reading.completed"),
  "First Reading completion should create audit-log placeholder.",
);

const referral = referBillToCommittee({
  user: luisUser,
  billId: acceptedBill.id,
  committeeId: "committee-campus-life",
});
assert(referral.ok, "Chair can refer bill to committee after First Reading.");
assert(referral.bill.status === "Committee Report Pending", "Referral should move bill to Committee Report Pending.");
assert(
  findStatusEventsByBillId(acceptedBill.id).some((event) => event.toStatus === "Referred to Committee"),
  "Referral should create Referred to Committee status event.",
);
assert(
  findStatusEventsByBillId(acceptedBill.id).some((event) => event.toStatus === "Committee Report Pending"),
  "Referral should create Committee Report Pending status event.",
);

const detailHtml = renderBillDetail({ user: luisUser, selectedBillId: acceptedBill.id });
assert(detailHtml.includes("Committee Report"), "Bill detail should display report section.");
assert(detailHtml.includes("No committee report has been submitted yet.") || detailHtml.includes("No committee report has been attached yet."), "Bill detail should show no-report empty state.");
assert(detailHtml.includes("Committee Report Pending"), "Bill detail should show corrected status/timeline.");

const reportPageHtml = renderCommitteeReportPage({ user: luisUser, bill: acceptedBill });
assert(reportPageHtml.includes("before Second Reading"), "Report page should place reports before Second Reading.");
assert(reportPageHtml.includes("No committee report has been recorded."), "Report page should show no-report empty state.");

const directoryHtml = renderCommitteeDirectory({ user: luisUser });
assert(directoryHtml.includes("Committee reports"), "Committee directory should include committee report count label.");
assert(directoryHtml.includes("Campus Life"), "Committee directory should render the adopted standing committee names.");

const publicDetail = renderBillDetail({ user: publicUser, selectedBillId: acceptedBill.id });
assert(publicDetail.includes("Committee Report"), "Public-safe detail can show report section for public-safe bill.");

if (failures.length) {
  console.error("Milestone 3 validation failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Milestone 3 validation passed.");
