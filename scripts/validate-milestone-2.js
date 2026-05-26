import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderBillDetail } from "../components/legislation/bill-detail.js";
import { renderBillSubmission } from "../components/legislation/bill-submission.js";
import { renderReviewQueue } from "../components/review/review-queue.js";
import { auditLogs } from "../lib/mock/audit-logs.js";
import { billRevisions, findRevisionsByBillId } from "../lib/mock/bill-revisions.js";
import { bills } from "../lib/mock/bills.js";
import { billStatusEvents, findStatusEventsByBillId } from "../lib/mock/bill-status-events.js";
import { findMembershipBySenatorId } from "../lib/mock/committee-memberships.js";
import { findSenatorByUserId } from "../lib/mock/senators.js";
import { users } from "../lib/mock/users.js";
import {
  acceptBillForFirstReading,
  canCurrentUserReviewBill,
  createBillDraft,
  getReviewQueueBills,
  rejectBillForRevision,
  resubmitBillRevision,
} from "../lib/workflow.js";

const REQUIRED_STATUSES = [
  "Draft Submitted",
  "Under Chair/Pro Tempore Review",
  "Rejected for Revision",
  "Resubmitted",
  "Accepted for First Reading",
];

const ALLOWED_CURRENT_STATUSES = [...REQUIRED_STATUSES, "First Reading Completed"];

const OLD_STATUS_LABELS = [
  "Submitted for Review",
  "Returned for Revision",
  "Approved",
  "Archived",
  "Vote Open",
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
  notesToReviewers: "Validation note for Luis and Jackson.",
});

assert(submitResult.ok, "Active senator should be able to submit a bill draft.");
assert(bills.length === startingBillCount + 1, "Submission should create a bill.");
assert(submitResult.bill.status === "Under Chair/Pro Tempore Review", "Submitted bill should route to Under Chair/Pro Tempore Review.");

const submitEvents = findStatusEventsByBillId(submitResult.bill.id);
assert(
  submitEvents.some((event) => event.toStatus === "Draft Submitted"),
  "Submission should create Draft Submitted status event.",
);
assert(
  submitEvents.some((event) => event.toStatus === "Under Chair/Pro Tempore Review"),
  "Submission should create Under Chair/Pro Tempore Review status event.",
);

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

assert(
  getReviewQueueBills().every((bill) => bill.status === "Under Chair/Pro Tempore Review"),
  "Review queue should only include Under Chair/Pro Tempore Review bills.",
);
assert(canCurrentUserReviewBill(luisUser, submitResult.bill), "Luis should be able to review a bill under review.");
assert(canCurrentUserReviewBill(jacksonUser, submitResult.bill), "Jackson should be able to review a bill under review.");
assert(!canCurrentUserReviewBill(senatorUser, submitResult.bill), "Unauthorized senator cannot accept or reject.");
assert(!canCurrentUserReviewBill(adminUser, submitResult.bill), "Admin review should remain placeholder-only unless explicitly delegated.");

const rejectWithoutNotes = rejectBillForRevision({
  user: luisUser,
  billId: submitResult.bill.id,
  rejectionNotes: "",
});
assert(!rejectWithoutNotes.ok, "Rejection without notes should fail.");

const rejectWithNotes = rejectBillForRevision({
  user: luisUser,
  billId: submitResult.bill.id,
  rejectionNotes: "Validation rejection notes are required and private.",
});
assert(rejectWithNotes.ok, "Rejection with notes should succeed.");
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
  notesToReviewers: "Response to Luis and Jackson.",
});
assert(resubmitResult.ok, "Sponsor should be able to resubmit rejected bill.");
assert(
  findRevisionsByBillId(submitResult.bill.id).length === revisionsBeforeResubmit + 1,
  "Resubmission should create a new revision.",
);
assert(resubmitResult.bill.status === "Under Chair/Pro Tempore Review", "Resubmitted bill should route back to review.");
assert(
  findStatusEventsByBillId(submitResult.bill.id).some((event) => event.toStatus === "Resubmitted"),
  "Resubmission should create Resubmitted status event.",
);

const acceptByJackson = acceptBillForFirstReading({
  user: jacksonUser,
  billId: submitResult.bill.id,
});
assert(acceptByJackson.ok, "Jackson should be able to accept a bill.");
assert(
  acceptByJackson.bill.status === "Accepted for First Reading",
  "Accepted bill should move to Accepted for First Reading.",
);
assert(
  Boolean(acceptByJackson.revision.acceptedForFirstReadingAt),
  "Accepted revision should receive acceptedForFirstReadingAt timestamp.",
);

const luisDraft = createBillDraft({
  user: senatorUser,
  senatorProfile,
  title: "Validation Luis Acceptance Bill",
  billType: "Resolution",
  assignedCommitteeId: senatorMembership.committeeId,
  plainEnglishSummary: "Creates a second validation draft for Luis acceptance.",
});
const acceptByLuis = acceptBillForFirstReading({
  user: luisUser,
  billId: luisDraft.bill.id,
});
assert(acceptByLuis.ok, "Luis should be able to accept a bill.");

for (const bill of [submitResult.bill, luisDraft.bill]) {
  const timeline = findStatusEventsByBillId(bill.id);
  assert(timeline.length >= 3, `Bill ${bill.id} should have status events for workflow actions.`);
}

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
  submissionHtml.includes("Submitted drafts are reviewed by Luis, Chair of Senate, and Jackson, Pro Tempore before being accepted for First Reading."),
  "Bill submission screen should include required Luis/Jackson copy.",
);
const queueHtml = renderReviewQueue({ user: luisUser });
assert(queueHtml.includes("Drafts Under Chair/Pro Tempore Review"), "Review queue should render the correct heading.");

const text = implementationText();
for (const status of REQUIRED_STATUSES) {
  assert(text.includes(status), `Required status label missing from implementation: ${status}`);
}
for (const oldStatus of OLD_STATUS_LABELS) {
  assert(!text.includes(oldStatus), `Old status label appears in implementation: ${oldStatus}`);
}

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
