import { renderBillDetail } from "../components/legislation/bill-detail.js";
import { renderPublicBillArchive } from "../components/public/public-bill-archive.js";
import { renderPublicBillDetail } from "../components/public/public-bill-detail.js";
import { renderPublicVotePopout } from "../components/voting/public-vote-popout.js";
import { auditLogs } from "../lib/mock/audit-logs.js";
import { findStatusEventsByBillId } from "../lib/mock/bill-status-events.js";
import { findBillById } from "../lib/mock/bills.js";
import { findMembershipBySenatorId } from "../lib/mock/committee-memberships.js";
import { meetings } from "../lib/mock/meetings.js";
import { publicBillRecords } from "../lib/mock/public-bill-records.js";
import { findSenatorByUserId } from "../lib/mock/senators.js";
import { users } from "../lib/mock/users.js";
import { findVoteSessionById } from "../lib/mock/vote-sessions.js";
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
import {
  castVote,
  closeVoteSession,
  getCurrentVoteForSenator,
  getPublicOpenVotePayload,
  openVoteSession,
} from "../lib/voting.js";
import {
  canPublishPublicRecord,
  filterPublicBillRecords,
  getPublicBillRecords,
  getPublicBillRecordByBillId,
  publishClosedVoteResult,
  searchPublicBillRecords,
} from "../lib/public-records.js";

const failures = [];

function assert(condition, message) {
  if (!condition) failures.push(message);
}

function userById(userId) {
  return users.find((user) => user.id === userId);
}

const luisUser = userById("user-luis");
const mayaUser = userById("user-senator-maya");
const amaraUser = userById("user-chair-amara");
const publicUser = userById("user-public");
const meeting = meetings.find((item) => item.id === "meeting-2026-05-28");

const testSession = findVoteSessionById("vote-test-1");
assert(castVote({ user: mayaUser, voteSessionId: testSession.id, choice: "Yes" }).ok, "M5 regression: Senator A can vote on open Test vote.");
assert(!castVote({ user: publicUser, voteSessionId: testSession.id, choice: "Yes" }).ok, "M5 regression: Public Viewer cannot vote.");
assert(castVote({ user: amaraUser, voteSessionId: testSession.id, choice: "No" }).ok, "M5 regression: Senator B can vote after Senator A.");
const mayaProfile = findSenatorByUserId(mayaUser.id);
const amaraProfile = findSenatorByUserId(amaraUser.id);
assert(getCurrentVoteForSenator(testSession.id, mayaProfile.id).choice === "Yes", "M5 regression: Senator A vote remains tied to Senator A.");
assert(getCurrentVoteForSenator(testSession.id, amaraProfile.id).choice === "No", "M5 regression: Senator B vote remains tied to Senator B.");

const publicOpenPayload = getPublicOpenVotePayload(testSession.id);
assert(publicOpenPayload, "M5 regression: Public open payload exists.");
for (const forbidden of ["yesCount", "noCount", "abstainCount", "presentCount", "finalResult", "rollCall", "choice"]) {
  assert(!JSON.stringify(publicOpenPayload).includes(forbidden), `M5 regression: Open public payload hides ${forbidden}.`);
}
const openPopoutHtml = renderPublicVotePopout({ meeting });
assert(openPopoutHtml.includes('data-testid="public-vote-popout"'), "M5 regression: Public pop-out exists.");
assert(!openPopoutHtml.includes("<dt>Yes</dt>"), "M5 regression: Open public pop-out hides Yes total.");
assert(!openPopoutHtml.includes("Public Roll-Call Record"), "M5 regression: Open public pop-out hides roll-call.");

const passedBill = findBillById("bill-parking-safety");
const passedSession = findVoteSessionById("vote-parking-safety-1");
assert(canPublishPublicRecord(luisUser, passedBill, passedSession), "Closed passed bill can publish public record.");
const passedPublish = publishClosedVoteResult({
  user: luisUser,
  billId: passedBill.id,
  voteSessionId: passedSession.id,
});
assert(passedPublish.ok, "Closed passed bill creates PublicBillRecord.");
assert(passedPublish.bill.status === "Public Record Published", "Bill moves to Public Record Published after publication.");

const failedScheduled = scheduledVoteFixture("Validation Failed Public Record Bill");
const failedSession = failedScheduled.voteSession;
assert(openVoteForFixture(failedSession.id), "Failed fixture opens vote.");
assert(castVote({ user: mayaUser, voteSessionId: failedSession.id, choice: "No" }).ok, "Failed fixture Maya vote recorded.");
assert(castVote({ user: amaraUser, voteSessionId: failedSession.id, choice: "No" }).ok, "Failed fixture Amara vote recorded.");
const failedClosed = closeVoteSession({ user: luisUser, voteSessionId: failedSession.id });
assert(failedClosed.ok && failedClosed.bill.status === "Failed", "Closed failed bill reaches Failed final status.");
const failedPublish = publishClosedVoteResult({
  user: luisUser,
  billId: failedClosed.bill.id,
  voteSessionId: failedSession.id,
});
assert(failedPublish.ok, "Closed failed bill creates PublicBillRecord.");

const pendingBill = findBillById("bill-meal-plan");
const pendingSession = findVoteSessionById("vote-meal-plan-1");
assert(!canPublishPublicRecord(luisUser, pendingBill, pendingSession), "Pending vote cannot publish public record.");
assert(!publishClosedVoteResult({ user: luisUser, billId: pendingBill.id, voteSessionId: pendingSession.id }).ok, "Pending vote publish attempt fails.");

assert(!publishClosedVoteResult({ user: luisUser, billId: "bill-test-vote", voteSessionId: "vote-test-1" }).ok, "Open vote cannot publish public record.");
assert(!publishClosedVoteResult({ user: luisUser, billId: "bill-library-hours", voteSessionId: passedSession.id }).ok, "Rejected draft cannot publish public record.");

const records = getPublicBillRecords();
assert(records.length >= 2, "Public archive returns published records.");
assert(records.every((record) => record.publicStatus === "Published"), "Public archive shows only published records.");
assert(!records.some((record) => record.billId === "bill-library-hours"), "Public archive does not show rejected drafts.");
const archiveHtml = renderPublicBillArchive();
assert(archiveHtml.includes("Published Bill Records"), "Public archive UI renders.");
assert(!archiveHtml.includes("Sponsor requests clarity"), "Public archive does not show rejection notes.");
assert(!archiveHtml.includes("Private Rejection Notes"), "Public archive does not show private rejection-note section.");

const detailHtml = renderPublicBillDetail({ billId: passedBill.id });
assert(detailHtml.includes("Passed"), "Public bill detail shows final result.");
assert(detailHtml.includes("<dt>Yes</dt>"), "Public bill detail shows final vote totals.");
assert(detailHtml.includes("Public Roll-Call Record"), "Public bill detail shows roll-call after publication.");
assert(!detailHtml.includes("Audit Placeholders"), "Public bill detail hides internal audit data.");
assert(!detailHtml.includes("Private Rejection Notes"), "Public bill detail hides private notes.");

assert(searchPublicBillRecords("Parking").some((record) => record.billId === passedBill.id), "Search returns matching public records.");
assert(filterPublicBillRecords({ committeeId: "committee-infrastructure" }).some((record) => record.billId === passedBill.id), "Committee filter works.");
assert(filterPublicBillRecords({ result: "Failed" }).some((record) => record.billId === failedClosed.bill.id), "Status/result filter works.");
assert(filterPublicBillRecords({ session: "2025-2026" }).some((record) => record.billId === passedBill.id), "Session filter works.");
assert(renderPublicBillArchive({ session: "2025-2026" }).includes("2025-2026"), "Public archive renders session filter and record session.");

assert(findStatusEventsByBillId(passedBill.id).some((event) => event.toStatus === "Public Record Published"), "Publishing creates status event.");
assert(auditLogs.some((entry) => entry.actionType === "public_record.published" && entry.entityId === passedPublish.publicBillRecord.id), "Publishing creates audit placeholder.");

const internalDetailHtml = renderBillDetail({ user: luisUser, selectedBillId: failedClosed.bill.id });
assert(internalDetailHtml.includes("Public record published"), "Internal bill detail shows publication state after publication.");
assert(getPublicBillRecordByBillId(passedBill.id), "PublicBillRecord can be fetched by bill ID.");

if (failures.length) {
  console.error("Milestone 6 validation failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Milestone 6 validation passed.");

function scheduledVoteFixture(title) {
  const senatorProfile = findSenatorByUserId(mayaUser.id);
  const membership = findMembershipBySenatorId(senatorProfile.id);
  const draft = createBillDraft({
    user: mayaUser,
    senatorProfile,
    title,
    billType: "Bill",
    sponsorSenatorProfileId: "senator-amara",
    plainEnglishSummary: `${title} validation summary.`,
    documentUrl: "https://example.edu/validation-publication",
    citationsConfirmed: true,
    undergraduateScopeConfirmed: true,
    submissionMethod: "Online platform",
  });
  assert(draft.ok, `${title}: draft created.`);
  assert(fileBillByProTempore({ user: userById("user-jackson"), billId: draft.bill.id }).ok, `${title}: filed.`);
  assert(acceptBillForFirstReadingByChair({ user: luisUser, billId: draft.bill.id }).ok, `${title}: accepted.`);
  assert(scheduleFirstReading({ user: luisUser, billId: draft.bill.id, meetingId: "meeting-2026-09-08" }).ok, `${title}: first reading scheduled.`);
  assert(completeFirstReading({ user: luisUser, billId: draft.bill.id }).ok, `${title}: first reading complete.`);
  assert(referBillToCommittee({ user: luisUser, billId: draft.bill.id, committeeId: "committee-campus-life" }).ok, `${title}: referred.`);
  const report = submitCommitteeReport({
    user: mayaUser,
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

function openVoteForFixture(voteSessionId) {
  return openVoteSession({ user: luisUser, voteSessionId }).ok;
}
