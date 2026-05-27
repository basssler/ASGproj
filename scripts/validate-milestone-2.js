import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderBillDetail } from "../components/legislation/bill-detail.js";
import { renderBillSubmission } from "../components/legislation/bill-submission.js";
import { renderReviewQueue } from "../components/review/review-queue.js";
import { auditLogs } from "../lib/mock/audit-logs.js";
import { billRevisions, findRevisionsByBillId } from "../lib/mock/bill-revisions.js";
import { BILL_STATUSES, bills } from "../lib/mock/bills.js";
import { billStatusEvents, findStatusEventsByBillId } from "../lib/mock/bill-status-events.js";
import { findMembershipBySenatorId } from "../lib/mock/committee-memberships.js";
import { findSenatorByUserId } from "../lib/mock/senators.js";
import { users } from "../lib/mock/users.js";
import {
  acceptBillForFirstReadingByChair,
  canCurrentUserAcceptRejectForFirstReading,
  createBillDraft,
  fileBillByProTempore,
  getReviewQueueBills,
  rejectBillForRevisionByChair,
  resubmitBillRevision,
} from "../lib/workflow.js";

const REQUIRED_STATUSES = [
  "Draft Submitted",
  "Filed by Pro Tempore",
  "Under Chair Review",
  "Rejected for Revision",
  "Resubmitted",
  "Accepted for First Reading",
];

const ALLOWED_CURRENT_STATUSES = [
  ...BILL_STATUSES,
];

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

const senatorUser = userById("user-senator-maya");
const senatorProfile = findSenatorByUserId(senatorUser.id);
const inactiveUser = userById("user-inactive-noah");
const inactiveProfile = findSenatorByUserId(inactiveUser.id);
const publicUser = userByRole("Public Viewer");
const luisUser = userById("user-luis");
const jacksonUser = userById("user-jackson");
const adminUser = userByRole("Admin");
const senatorMembership = findMembershipBySenatorId(senatorProfile.id);

const startingBillCount = bills.length;
const submitResult = createBillDraft({
  user: senatorUser,
  senatorProfile,
  title: "Validation Student Services Bill",
  billType: "Bill",
  assignedCommitteeId: senatorMembership.committeeId,
  plainEnglishSummary: "Creates a validation draft for Milestone 2 testing.",
  documentUrl: "Validation document placeholder",
  notesToReviewers: "Validation note for the Pro Tempore and Chair.",
});

assert(submitResult.ok, "Active senator should be able to submit a bill draft.");
assert(bills.length === startingBillCount + 1, "Submission should create a bill.");
assert(submitResult.bill.status === "Draft Submitted", "Submitted bill should remain Draft Submitted until Pro Tempore filing.");

const inactiveSubmit = createBillDraft({
  user: inactiveUser,
  senatorProfile: inactiveProfile,
  title: "Inactive Senator Draft",
  billType: "Bill",
  assignedCommitteeId: "committee-finance",
  plainEnglishSummary: "Should not submit.",
});
assert(!inactiveSubmit.ok, "Inactive senator cannot submit a bill.");

const publicSubmit = createBillDraft({
  user: publicUser,
  senatorProfile: null,
  title: "Public Draft",
  billType: "Bill",
  assignedCommitteeId: "committee-finance",
  plainEnglishSummary: "Should not submit.",
});
assert(!publicSubmit.ok, "Public Viewer cannot submit a bill.");

assert(!canCurrentUserAcceptRejectForFirstReading(jacksonUser, submitResult.bill), "Pro Tempore cannot accept or reject for First Reading.");
assert(!canCurrentUserAcceptRejectForFirstReading(senatorUser, submitResult.bill), "Unauthorized senator cannot accept or reject.");
assert(!canCurrentUserAcceptRejectForFirstReading(adminUser, submitResult.bill), "Admin review remains placeholder-only unless explicitly delegated.");

const fileResult = fileBillByProTempore({
  user: jacksonUser,
  billId: submitResult.bill.id,
});
assert(fileResult.ok, "Pro Tempore should be able to file a submitted bill.");
assert(fileResult.bill.status === "Under Chair Review", "Filed bill should route to Under Chair Review.");

const fileEvents = findStatusEventsByBillId(submitResult.bill.id);
assert(fileEvents.some((event) => event.toStatus === "Draft Submitted"), "Submission should create Draft Submitted status event.");
assert(fileEvents.some((event) => event.toStatus === "Filed by Pro Tempore"), "Filing should create Filed by Pro Tempore status event.");
assert(fileEvents.some((event) => event.toStatus === "Under Chair Review"), "Filing should route bill to Under Chair Review.");

assert(
  getReviewQueueBills().every((bill) => ["Draft Submitted", "Resubmitted", "Under Chair Review"].includes(bill.status)),
  "Review queue should include only submitted, resubmitted, or Chair-review bills.",
);
assert(canCurrentUserAcceptRejectForFirstReading(luisUser, submitResult.bill), "Chair should be able to review a filed bill under Chair review.");
assert(!canCurrentUserAcceptRejectForFirstReading(jacksonUser, submitResult.bill), "Pro Tempore cannot accept or reject a filed bill.");

const rejectWithoutNotes = rejectBillForRevisionByChair({
  user: luisUser,
  billId: submitResult.bill.id,
  rejectionNotes: "",
});
assert(!rejectWithoutNotes.ok, "Rejection without notes should fail.");

const rejectWithNotes = rejectBillForRevisionByChair({
  user: luisUser,
  billId: submitResult.bill.id,
  rejectionNotes: "Validation rejection notes are required and private.",
});
assert(rejectWithNotes.ok, "Chair rejection with notes should succeed.");
assert(rejectWithNotes.bill.status === "Rejected for Revision", "Rejected bill should move to Rejected for Revision.");

const publicRejectedDetail = renderBillDetail({ user: publicUser, selectedBillId: submitResult.bill.id });
assert(!publicRejectedDetail.includes("Validation rejection notes"), "Public Viewer must not see rejected draft notes.");
assert(publicRejectedDetail.includes("This draft is not public."), "Public Viewer should receive private draft empty state.");

const revisionsBeforeResubmit = findRevisionsByBillId(submitResult.bill.id).length;
const resubmitResult = resubmitBillRevision({
  user: senatorUser,
  billId: submitResult.bill.id,
  plainEnglishSummary: "Updated validation summary after rejection.",
  documentUrl: "Revised validation document placeholder",
  changeSummary: "Added requested validation details.",
  notesToReviewers: "Response to Pro Tempore and Chair.",
});
assert(resubmitResult.ok, "Sponsor should be able to resubmit rejected bill.");
assert(findRevisionsByBillId(submitResult.bill.id).length === revisionsBeforeResubmit + 1, "Resubmission should create a new revision.");
assert(resubmitResult.bill.status === "Resubmitted", "Resubmitted bill should await Pro Tempore filing.");

const refiling = fileBillByProTempore({ user: jacksonUser, billId: submitResult.bill.id });
assert(refiling.ok, "Pro Tempore should be able to file a resubmitted bill.");

const acceptByLuis = acceptBillForFirstReadingByChair({
  user: luisUser,
  billId: submitResult.bill.id,
});
assert(acceptByLuis.ok, "Chair should be able to accept a filed bill.");
assert(acceptByLuis.bill.status === "Accepted for First Reading", "Accepted bill should move to Accepted for First Reading.");
assert(Boolean(acceptByLuis.revision.acceptedForFirstReadingAt), "Accepted revision should receive acceptedForFirstReadingAt timestamp.");

const jacksonDraft = createBillDraft({
  user: senatorUser,
  senatorProfile,
  title: "Validation Pro Tempore Cannot Accept Bill",
  billType: "Resolution",
  assignedCommitteeId: senatorMembership.committeeId,
  plainEnglishSummary: "Creates a second validation draft for Pro Tempore permission testing.",
});
fileBillByProTempore({ user: jacksonUser, billId: jacksonDraft.bill.id });
const acceptByJackson = acceptBillForFirstReadingByChair({
  user: jacksonUser,
  billId: jacksonDraft.bill.id,
});
assert(!acceptByJackson.ok, "Pro Tempore cannot accept a bill for First Reading.");

assert(
  auditLogs.some((entry) => entry.entityId === submitResult.bill.id && entry.actionType === "bill.filed.pro_tempore"),
  "Pro Tempore filing should create audit-log placeholder.",
);
assert(
  auditLogs.some((entry) => entry.entityId === submitResult.bill.id && entry.actionType === "bill.review.rejected"),
  "Review rejection should create audit-log placeholder.",
);
assert(
  auditLogs.some((entry) => entry.entityId === submitResult.bill.id && entry.actionType === "bill.review.accepted"),
  "Review acceptance should create audit-log placeholder.",
);

const submissionHtml = renderBillSubmission({ user: senatorUser, senatorProfile });
assert(
  submissionHtml.includes("Submitted drafts are received and filed by Jackson, Pro Tempore"),
  "Bill submission screen should include Pro Tempore filing copy.",
);
const queueHtml = renderReviewQueue({ user: luisUser });
assert(queueHtml.includes("Drafts Awaiting Filing Or Chair Decision"), "Review queue should render corrected heading.");

const text = implementationText();
for (const status of REQUIRED_STATUSES) {
  assert(text.includes(status), `Required status label missing from implementation: ${status}`);
}
assert(!text.includes("Under Chair/Pro Tempore Review"), "Old joint review status must not appear in implementation.");
assert(!text.includes("Luis/Jackson"), "Old Luis/Jackson joint review wording must not appear in implementation.");

for (const bill of bills) {
  assert(ALLOWED_CURRENT_STATUSES.includes(bill.status), `Bill has invalid current status: ${bill.status}`);
}
for (const event of billStatusEvents) {
  assert(ALLOWED_CURRENT_STATUSES.includes(event.toStatus), `Status event has invalid toStatus: ${event.toStatus}`);
}
for (const revision of billRevisions) {
  assert(revision.billId, `Revision ${revision.id} must belong to a bill.`);
}

if (failures.length) {
  console.error("Milestone 2 validation failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Milestone 2 validation passed.");
