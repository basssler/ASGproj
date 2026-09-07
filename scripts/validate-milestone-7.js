import { renderAdminDashboard } from "../components/admin/admin-dashboard.js";
import { renderAuditLogPanel } from "../components/admin/audit-log-panel.js";
import { renderBillDetail } from "../components/legislation/bill-detail.js";
import { renderPublicVotePopout } from "../components/voting/public-vote-popout.js";
import { appendAuditLog, getAuditLogs, getVisibleAuditLogsForUser } from "../lib/audit.js";
import {
  correctBillMetadata,
  correctCommitteeAssignment,
  correctSenatorStatus,
  createClosedVoteCorrectionPlaceholder,
  flagPublicRecordCorrection,
} from "../lib/admin.js";
import { agendaItems } from "../lib/mock/agenda-items.js";
import { auditLogs } from "../lib/mock/audit-logs.js";
import { bills, findBillById } from "../lib/mock/bills.js";
import { findMembershipBySenatorId } from "../lib/mock/committee-memberships.js";
import { publicBillRecords } from "../lib/mock/public-bill-records.js";
import { senators, findSenatorByUserId } from "../lib/mock/senators.js";
import { users } from "../lib/mock/users.js";
import { voteRecords } from "../lib/mock/vote-records.js";
import { findVoteSessionById, voteSessions } from "../lib/mock/vote-sessions.js";
import {
  acceptBillForFirstReadingByChair,
  completeFirstReading,
  createBillDraft,
  fileBillByProTempore,
  referBillToCommittee,
  scheduleFirstReading,
  scheduleSecondReadingVote,
  submitCommitteeReport,
} from "../lib/workflow.js";
import { castVote, changeVote, closeVoteSession, getPublicOpenVotePayload, openVoteSession } from "../lib/voting.js";
import { publishClosedVoteResult } from "../lib/public-records.js";
import { getWorkflowExceptions } from "../lib/workflow-audit.js";

const failures = [];

function assert(condition, message) {
  if (!condition) failures.push(message);
}

function userById(userId) {
  return users.find((user) => user.id === userId);
}

const adminUser = userById("user-admin-elena");
const senatorUser = userById("user-senator-maya");
const publicUser = userById("user-public");
const luisUser = userById("user-luis");
const jacksonUser = userById("user-jackson");
const mayaProfile = findSenatorByUserId(senatorUser.id);
const amaraUser = userById("user-chair-amara");
const amaraProfile = findSenatorByUserId(amaraUser.id);

const adminHtml = renderAdminDashboard({ user: adminUser });
assert(adminHtml.includes('data-testid="admin-dashboard"'), "Admin dashboard exists.");
assert(adminHtml.includes("Audited Correction Flows"), "Admin can see admin controls.");
assert(!renderAdminDashboard({ user: senatorUser }).includes("admin-dashboard"), "Senator cannot see admin controls.");
assert(!renderAdminDashboard({ user: publicUser }).includes("admin-dashboard"), "Public Viewer cannot see admin controls.");

const auditCountBefore = auditLogs.length;
const statusWithoutReason = correctSenatorStatus({
  user: adminUser,
  senatorProfileId: mayaProfile.id,
  activeStatus: "inactive",
  votingEligible: false,
  reason: "",
});
assert(!statusWithoutReason.ok, "Senator status correction requires reason.");
const statusWithReason = correctSenatorStatus({
  user: adminUser,
  senatorProfileId: mayaProfile.id,
  activeStatus: "inactive",
  votingEligible: false,
  reason: "Validation status correction.",
});
assert(statusWithReason.ok, "Senator status correction succeeds with reason.");
assert(statusWithReason.auditLog.oldValue.includes("activeStatus"), "Senator status audit preserves old value.");
assert(statusWithReason.auditLog.newValue.includes("inactive"), "Senator status audit preserves new value.");

const assignmentWithoutReason = correctCommitteeAssignment({
  user: adminUser,
  senatorProfileId: amaraProfile.id,
  committeeId: "committee-campus-life",
  reason: "",
});
assert(!assignmentWithoutReason.ok, "Committee assignment correction requires reason.");
const assignmentWithReason = correctCommitteeAssignment({
  user: adminUser,
  senatorProfileId: amaraProfile.id,
  committeeId: "committee-campus-life",
  reason: "Validation committee correction.",
});
assert(assignmentWithReason.ok, "Committee assignment correction succeeds with reason.");
assert(assignmentWithReason.auditLog.oldValue.includes("committee-academics"), "Committee assignment audit preserves old value.");
assert(assignmentWithReason.auditLog.newValue.includes("committee-campus-life"), "Committee assignment audit preserves new value.");

const billWithoutReason = correctBillMetadata({
  user: adminUser,
  billId: "bill-campus-transit",
  title: "Corrected Campus Transit Access Resolution",
  reason: "",
});
assert(!billWithoutReason.ok, "Bill metadata correction requires reason.");
const billWithReason = correctBillMetadata({
  user: adminUser,
  billId: "bill-campus-transit",
  title: "Corrected Campus Transit Access Resolution",
  reason: "Validation bill metadata correction.",
});
assert(billWithReason.ok, "Bill metadata correction succeeds with reason.");
assert(billWithReason.auditLog.oldValue.includes("Campus Transit Access Resolution"), "Bill metadata audit preserves old value.");
assert(billWithReason.auditLog.newValue.includes("Corrected Campus Transit Access Resolution"), "Bill metadata audit preserves new value.");

const closedVoteWithoutReason = createClosedVoteCorrectionPlaceholder({
  user: adminUser,
  voteSessionId: "vote-parking-safety-1",
  field: "yesCount",
  correctedValue: "4",
  reason: "",
});
assert(!closedVoteWithoutReason.ok, "Closed vote correction placeholder requires reason.");
const closedVoteWithReason = createClosedVoteCorrectionPlaceholder({
  user: adminUser,
  voteSessionId: "vote-parking-safety-1",
  field: "yesCount",
  correctedValue: "4",
  reason: "Validation closed vote correction placeholder.",
});
assert(closedVoteWithReason.ok, "Closed vote correction placeholder succeeds with reason.");
assert(closedVoteWithReason.auditLog.oldValue.includes("yesCount"), "Closed vote correction audit preserves old value.");
assert(closedVoteWithReason.auditLog.newValue.includes("4"), "Closed vote correction audit preserves new value.");

if (!publicBillRecords.length) {
  const publishResult = publishClosedVoteResult({
    user: luisUser,
    billId: "bill-parking-safety",
    voteSessionId: "vote-parking-safety-1",
  });
  assert(publishResult.ok, "Validation setup can publish a public record.");
}
const publicRecord = publicBillRecords[0];
const publicRecordWithoutReason = flagPublicRecordCorrection({
  user: adminUser,
  publicRecordId: publicRecord.id,
  reason: "",
});
assert(!publicRecordWithoutReason.ok, "Public record correction placeholder requires reason.");
const publicRecordWithReason = flagPublicRecordCorrection({
  user: adminUser,
  publicRecordId: publicRecord.id,
  reason: "Validation public record correction flag.",
});
assert(publicRecordWithReason.ok, "Public record correction placeholder succeeds with reason.");
assert(publicRecordWithReason.auditLog.oldValue.includes("correctionFlagged"), "Public record correction audit preserves old value.");
assert(publicRecordWithReason.auditLog.newValue.includes("contentEdited"), "Public record correction audit preserves new value.");

assert(auditLogs.length >= auditCountBefore + 5, "Each correction creates audit log entry.");
assert(getAuditLogs().every((entry) => entry.actorUserId && entry.actionType && entry.entityType && entry.entityId && entry.reason && entry.createdAt), "Audit log entries have actor, action, entity, reason, timestamp.");
const attemptedBadAudit = appendAuditLog({
  actorUserId: adminUser.id,
  actionType: "validation.missing_reason",
  entityType: "Bill",
  entityId: "bill-campus-transit",
  oldValue: "old",
  newValue: "new",
  reason: "",
});
assert(!attemptedBadAudit.ok, "Audit helper rejects sensitive action without reason.");
assert(auditLogs.length >= auditCountBefore + 5, "Audit log remains append-only and does not remove prior entries.");
assert(getVisibleAuditLogsForUser(publicUser).length === 0, "Public Viewer cannot see audit log.");
assert(renderAuditLogPanel({ user: publicUser }).includes("Audit log access is restricted."), "Public Viewer audit panel is restricted.");

const voteAuditFixture = scheduledVoteFixture("Validation M7 Vote Audit Bill");
assert(openVoteSession({ user: luisUser, voteSessionId: voteAuditFixture.voteSession.id }).ok, "Validation setup opens a vote to create audit coverage.");
assert(castVote({ user: jacksonUser, voteSessionId: voteAuditFixture.voteSession.id, choice: "Yes" }).ok, "Validation setup records an eligible non-Chair vote before close.");
assert(closeVoteSession({ user: luisUser, voteSessionId: voteAuditFixture.voteSession.id }).ok, "Validation setup closes a vote to create audit coverage.");

for (const actionType of [
  "bill.review.accepted",
  "bill.review.returned_for_revision",
  "bill.filed.pro_tempore",
  "bill.committee.referred",
  "committee_report.submitted",
  "bill.first_reading.completed",
  "bill.second_reading_vote.scheduled",
  "vote.opened",
  "vote.closed",
  "public_record.published",
  "senator.status.corrected",
  "committee_assignment.corrected",
  "bill.metadata.corrected",
  "vote_record.correction_placeholder",
  "public_record.correction_flagged",
]) {
  assert(auditLogs.some((entry) => entry.actionType === actionType), `Sensitive action has audit entry: ${actionType}`);
}

const publicRejectedDetail = renderBillDetail({ user: publicUser, selectedBillId: "bill-library-hours" });
assert(!publicRejectedDetail.includes("Please add fiscal impact"), "Public Viewer cannot see rejected draft notes.");
assert(!publicRejectedDetail.includes("Notes to Pro Tempore and Chair"), "Public Viewer cannot see private draft notes.");
const openPayload = getPublicOpenVotePayload("vote-test-1");
assert(openPayload && !("yesCount" in openPayload), "Public Viewer cannot see open vote totals.");
assert(!JSON.stringify(openPayload).includes("choice"), "Public Viewer cannot see individual open vote choices.");
const openPopout = renderPublicVotePopout({ meeting: { id: "meeting-2026-05-28" } });
assert(!openPopout.includes("<dt>Yes</dt>"), "Open public pop-out hides totals.");
assert(!acceptBillForFirstReadingByChair({ user: jacksonUser, billId: "bill-campus-transit" }).ok, "Pro Tempore cannot accept/reject bill for First Reading.");
assert(acceptBillForFirstReadingByChair({ user: luisUser, billId: "bill-campus-transit" }).ok, "Chair can accept bill for First Reading.");
assert(!submitCommitteeReport({
  user: amaraUser,
  billId: "bill-textbook-costs",
  reportTitle: "Wrong committee validation report",
  recommendation: "Pass",
  reportText: "Wrong committee should fail.",
}).ok, "Wrong committee chair cannot submit report.");
assert(!castVote({ user: userById("user-inactive-noah"), voteSessionId: "vote-test-1", choice: "Yes" }).ok, "Inactive senator cannot vote.");
assert(!changeVote({ user: senatorUser, voteSessionId: "vote-parking-safety-1", choice: "No" }).ok, "Closed vote cannot be changed without correction flow.");
assert(flagPublicRecordCorrection({ user: adminUser, publicRecordId: publicRecord.id, reason: "Validation published record placeholder." }).ok, "Published record changes require correction placeholder.");

const exceptionStart = getWorkflowExceptions().length;
const reportExceptionBill = findBillById("bill-meal-plan");
const originalMealReport = reportExceptionBill.committeeReportId;
reportExceptionBill.committeeReportId = null;
assert(getWorkflowExceptions().some((item) => item.code === "bill.second_reading_missing_report"), "Missing report before vote scheduling is flagged.");
reportExceptionBill.committeeReportId = originalMealReport;

const brokenPublicRecord = {
  id: "public-record-validation-broken",
  billId: "bill-meal-plan",
  publicStatus: "Published",
  summary: "Broken public record validation.",
  finalResult: "Passed",
  voteSessionId: "vote-meal-plan-1",
  publishedAt: new Date().toISOString(),
  publishedByUserId: adminUser.id,
  lastCorrectedAt: null,
};
publicBillRecords.push(brokenPublicRecord);
assert(getWorkflowExceptions().some((item) => item.code === "public_record.non_closed_vote"), "Public record without closed vote is flagged.");
publicBillRecords.pop();

const closedSession = findVoteSessionById("vote-parking-safety-1");
const originalFinalResult = closedSession.finalResult;
closedSession.finalResult = null;
assert(getWorkflowExceptions().some((item) => item.code === "vote.closed_missing_final_result"), "Closed vote without final result is flagged.");
closedSession.finalResult = originalFinalResult;

const openSession = findVoteSessionById("vote-test-1");
const originalAgendaItemId = openSession.agendaItemId;
openSession.agendaItemId = "missing-agenda-item";
assert(getWorkflowExceptions().some((item) => item.code === "vote.open_missing_agenda_item"), "Open vote with no agenda item is flagged.");
openSession.agendaItemId = originalAgendaItemId;

const originalYesCount = closedSession.yesCount;
closedSession.yesCount = originalYesCount + 1;
assert(getWorkflowExceptions().some((item) => item.code === "vote.totals_mismatch"), "Vote totals mismatch is flagged.");
closedSession.yesCount = originalYesCount;

assert(getWorkflowExceptions().length >= exceptionStart, "Workflow exception scanner remains callable after synthetic checks.");
assert(agendaItems.length > 0 && voteRecords.length > 0 && senators.length > 0, "Validation fixtures remain loaded.");

if (failures.length) {
  console.error("Milestone 7 validation failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Milestone 7 validation passed.");

function scheduledVoteFixture(title) {
  const draftingProfile = findSenatorByUserId(jacksonUser.id);
  const draft = createBillDraft({
    user: jacksonUser,
    senatorProfile: draftingProfile,
    title,
    billType: "Bill",
    sponsorSenatorProfileId: "senator-amara",
    plainEnglishSummary: `${title} validation summary.`,
    documentUrl: "https://example.edu/validation-admin",
    citationsConfirmed: true,
    undergraduateScopeConfirmed: true,
    submissionMethod: "Online platform",
  });
  assert(draft.ok, `${title}: draft created.`);
  assert(fileBillByProTempore({ user: jacksonUser, billId: draft.bill.id }).ok, `${title}: filed.`);
  assert(acceptBillForFirstReadingByChair({ user: luisUser, billId: draft.bill.id }).ok, `${title}: accepted.`);
  assert(scheduleFirstReading({ user: luisUser, billId: draft.bill.id, meetingId: "meeting-2026-09-08" }).ok, `${title}: first reading scheduled.`);
  assert(completeFirstReading({ user: luisUser, billId: draft.bill.id }).ok, `${title}: first reading complete.`);
  assert(referBillToCommittee({ user: luisUser, billId: draft.bill.id, committeeId: "committee-research" }).ok, `${title}: referred.`);
  const report = submitCommitteeReport({
    user: jacksonUser,
    billId: draft.bill.id,
    reportTitle: `${title} Committee Report`,
    recommendation: "Pass",
    reportText: "The committee recommends passage.",
    rationale: "The proposal is ready for Senate consideration.",
    recommendationWasUnanimous: true,
    majorityReport: "The committee unanimously recommends passage.",
    amendmentsSummary: "No amendments recommended.",
  });
  assert(report.ok, `${title}: report submitted.`);
  const scheduled = scheduleSecondReadingVote({
    user: luisUser,
    billId: draft.bill.id,
    meetingId: "meeting-2026-09-08",
    motionText: `Motion to pass ${title}.`,
    billRevisionId: draft.bill.currentRevisionId,
    committeeReportId: report.report.id,
  });
  assert(scheduled.ok, `${title}: vote scheduled.`);
  return scheduled;
}
