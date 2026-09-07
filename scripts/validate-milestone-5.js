import { renderBillDetail } from "../components/legislation/bill-detail.js";
import { renderMeetingAgenda } from "../components/meetings/meeting-agenda.js";
import { renderLiveVotingControlPanel } from "../components/voting/live-voting-control-panel.js";
import { renderPublicVotePopout } from "../components/voting/public-vote-popout.js";
import { renderSenatorVotingScreen } from "../components/voting/senator-voting-screen.js";
import { bills } from "../lib/mock/bills.js";
import { findStatusEventsByBillId } from "../lib/mock/bill-status-events.js";
import { findMembershipBySenatorId } from "../lib/mock/committee-memberships.js";
import { meetings } from "../lib/mock/meetings.js";
import { findSenatorByUserId } from "../lib/mock/senators.js";
import { users } from "../lib/mock/users.js";
import { findVoteRecordsBySessionId } from "../lib/mock/vote-records.js";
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
  calculateQuorum,
  calculateQuorumRequired,
  calculateVoteTotals,
  castVote,
  changeVote,
  closeVoteSession,
  canCurrentUserVote,
  getCurrentVoteForSenator,
  getVotingBlockedReason,
  getPublicClosedVotePayload,
  getPublicOpenVotePayload,
  getVoteSessionsByStatus,
  openVoteSession,
} from "../lib/voting.js";

const failures = [];

function assert(condition, message) {
  if (!condition) failures.push(message);
}

function userById(userId) {
  return users.find((user) => user.id === userId);
}

function scheduledVoteFixture(title) {
  const senatorUser = userById("user-senator-maya");
  const senatorProfile = findSenatorByUserId(senatorUser.id);
  const membership = findMembershipBySenatorId(senatorProfile.id);
  const luisUser = userById("user-luis");
  const jacksonUser = userById("user-jackson");
  const draft = createBillDraft({
    user: senatorUser,
    senatorProfile,
    title,
    billType: "Bill",
    sponsorSenatorProfileId: "senator-amara",
    plainEnglishSummary: `${title} validation summary.`,
    documentUrl: "https://example.edu/validation-live-vote",
    citationsConfirmed: true,
    undergraduateScopeConfirmed: true,
    submissionMethod: "Online platform",
  });
  assert(draft.ok, `${title}: draft created.`);
  assert(fileBillByProTempore({ user: jacksonUser, billId: draft.bill.id }).ok, `${title}: filed.`);
  assert(acceptBillForFirstReadingByChair({ user: luisUser, billId: draft.bill.id }).ok, `${title}: accepted.`);
  assert(scheduleFirstReading({ user: luisUser, billId: draft.bill.id, meetingId: "meeting-2026-09-08" }).ok, `${title}: first reading scheduled.`);
  assert(completeFirstReading({ user: luisUser, billId: draft.bill.id }).ok, `${title}: first reading complete.`);
  assert(referBillToCommittee({ user: luisUser, billId: draft.bill.id, committeeId: "committee-campus-life" }).ok, `${title}: referred.`);
  const report = submitCommitteeReport({
    user: senatorUser,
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

const luisUser = userById("user-luis");
const jacksonUser = userById("user-jackson");
const mayaUser = userById("user-senator-maya");
const amaraUser = userById("user-chair-amara");
const inactiveUser = userById("user-inactive-noah");
const publicUser = userById("user-public");
const meeting = meetings.find((item) => item.id === "meeting-2026-09-08");
const seededTestSession = findVoteSessionById("vote-test-1");
const seededMealPlanSession = findVoteSessionById("vote-meal-plan-1");
const seededParkingSession = findVoteSessionById("vote-parking-safety-1");

assert(calculateQuorumRequired(51) === 26, "Quorum is 26 when 51 senators are on roll.");
assert(calculateQuorumRequired(49) === 25, "Quorum is 25 when 49 senators are on roll.");

assert(seededTestSession?.status === "Open", "Seeded Test vote is Open for manual QA.");
assert(seededMealPlanSession?.status === "Pending", "Seeded Meal Plan vote is Pending and clearly not open yet.");
assert(seededParkingSession?.status === "Closed", "Seeded Parking Safety vote is Closed for public closed display QA.");

const groupedSessions = getVoteSessionsByStatus();
assert(groupedSessions.open.some((item) => item.id === "vote-test-1"), "Vote session list includes Open sessions.");
assert(groupedSessions.pending.some((item) => item.id === "vote-meal-plan-1"), "Vote session list includes Pending sessions.");
assert(groupedSessions.closed.some((item) => item.id === "vote-parking-safety-1"), "Vote session list includes Closed sessions.");

assert(canCurrentUserVote(mayaUser, seededTestSession), "Senator A can vote on an open vote.");
assert(!canCurrentUserVote(publicUser, seededTestSession), "Public Viewer cannot vote.");
assert(getVotingBlockedReason(publicUser, seededTestSession) === "Public viewers cannot vote.", "Public Viewer blocked reason is clear.");
assert(getVotingBlockedReason(inactiveUser, seededTestSession) === "Inactive senators are not eligible to vote.", "Inactive senator blocked reason is clear.");
assert(getVotingBlockedReason(mayaUser, seededMealPlanSession) === "This vote has not opened yet.", "Pending vote session blocks voting with a clear not-open reason.");
assert(getVotingBlockedReason(mayaUser, seededParkingSession) === "This vote is closed.", "Closed vote session blocks voting with a clear closed reason.");

const mayaSeededVote = castVote({ user: mayaUser, voteSessionId: seededTestSession.id, choice: "Yes" });
assert(mayaSeededVote.ok, "Senator A can vote on the seeded open Test vote.");
const amaraSeededVote = castVote({ user: amaraUser, voteSessionId: seededTestSession.id, choice: "No" });
assert(amaraSeededVote.ok, "Switching to Senator B after Senator A votes does not block Senator B.");
const mayaSeededProfile = findSenatorByUserId(mayaUser.id);
const amaraSeededProfile = findSenatorByUserId(amaraUser.id);
assert(getCurrentVoteForSenator(seededTestSession.id, mayaSeededProfile.id).choice === "Yes", "Senator A seeded vote is keyed to Senator A.");
assert(getCurrentVoteForSenator(seededTestSession.id, amaraSeededProfile.id).choice === "No", "Senator B seeded vote is keyed to Senator B.");
assert(changeVote({ user: mayaUser, voteSessionId: seededTestSession.id, choice: "Present" }).ok, "Senator A can change their own open vote.");
assert(getCurrentVoteForSenator(seededTestSession.id, mayaSeededProfile.id).choice === "Present", "Senator A vote change updates Senator A only.");
assert(getCurrentVoteForSenator(seededTestSession.id, amaraSeededProfile.id).choice === "No", "Senator A changing vote does not change Senator B's vote.");
assert(
  findVoteRecordsBySessionId(seededTestSession.id).every((record) => record.voteSessionId === seededTestSession.id && record.senatorProfileId),
  "Vote records are keyed by voteSessionId and senatorProfileId.",
);
assert(closeVoteSession({ user: luisUser, voteSessionId: seededTestSession.id }).ok, "Seeded Test vote can close after switching regression checks.");

const scheduled = scheduledVoteFixture("Validation Live Vote Bill");
const session = scheduled.voteSession;
const bill = scheduled.bill;

assert(session.status === "Pending", "Pending vote session exists after Second Reading/vote scheduling.");

const originalStatus = bill.status;
bill.status = "Committee Report Submitted";
assert(!openVoteSession({ user: luisUser, voteSessionId: session.id }).ok, "Vote cannot open if bill is not Scheduled for Second Reading / Vote.");
bill.status = originalStatus;

const originalReportId = bill.committeeReportId;
bill.committeeReportId = null;
assert(!openVoteSession({ user: luisUser, voteSessionId: session.id }).ok, "Vote cannot open without committee report.");
bill.committeeReportId = originalReportId;

const originalMotion = session.motionText;
session.motionText = "";
assert(!openVoteSession({ user: luisUser, voteSessionId: session.id }).ok, "Vote cannot open without motion text.");
session.motionText = originalMotion;

assert(!openVoteSession({ user: jacksonUser, voteSessionId: session.id }).ok, "Unauthorized user cannot open vote.");
const opened = openVoteSession({ user: luisUser, voteSessionId: session.id });
assert(opened.ok, "Authorized operator can open vote.");
assert(opened.voteSession.status === "Open", "VoteSession status moves Pending to Open.");
assert(opened.bill.status === "Live Vote Open", "Bill lifecycle moves to Live Vote Open.");

const openPayload = getPublicOpenVotePayload(session.id);
assert(openPayload, "Public open payload exists.");
for (const forbidden of ["yesCount", "noCount", "abstainCount", "presentCount", "finalResult", "rollCall"]) {
  assert(!(forbidden in openPayload), `Public open payload must not include ${forbidden}.`);
}
assert(!("participationStatus" in openPayload), "Public open payload does not expose individual participation rows while open.");

const openPopoutHtml = renderPublicVotePopout({ meeting });
assert(openPopoutHtml.includes('data-public-vote-status="Open"'), "Public pop-out open view renders.");
assert(!openPopoutHtml.includes("<dt>Yes</dt>"), "Public pop-out open view hides Yes total.");
assert(!openPopoutHtml.includes("<dt>No</dt>"), "Public pop-out open view hides No total.");
assert(!openPopoutHtml.includes("<dt>Abstain</dt>"), "Public pop-out open view hides Abstain total.");
assert(!openPopoutHtml.includes("<dt>Present</dt>"), "Public pop-out open view hides Present total.");
assert(!openPopoutHtml.includes("Final result"), "Public pop-out open view hides final result projection.");
assert(!openPopoutHtml.includes("Public Roll-Call Record"), "Public pop-out open view hides roll-call.");
assert(openPopoutHtml.includes("Votes submitted"), "Public pop-out open view shows submitted count.");

assert(castVote({ user: mayaUser, voteSessionId: session.id, choice: "Yes" }).ok, "Active eligible senator can vote Yes.");
assert(castVote({ user: amaraUser, voteSessionId: session.id, choice: "No" }).ok, "Active eligible senator can vote No.");
const amaraProfile = findSenatorByUserId(amaraUser.id);
assert(getCurrentVoteForSenator(session.id, amaraProfile.id).choice === "No", "Senator B can cast their own vote on the same open vote.");
assert(!castVote({ user: luisUser, voteSessionId: session.id, choice: "Abstain" }).ok, "Chair ballot stays locked unless a tie-authorized exception is recorded.");
assert(castVote({ user: jacksonUser, voteSessionId: session.id, choice: "Present" }).ok, "Active eligible senator can vote Present.");
assert(!castVote({ user: inactiveUser, voteSessionId: session.id, choice: "Yes" }).ok, "Inactive senator cannot vote.");
assert(!castVote({ user: publicUser, voteSessionId: session.id, choice: "Yes" }).ok, "Public Viewer cannot vote.");

const mayaProfile = findSenatorByUserId(mayaUser.id);
assert(changeVote({ user: mayaUser, voteSessionId: session.id, choice: "Present" }).ok, "Senator can change vote while open.");
assert(getCurrentVoteForSenator(session.id, mayaProfile.id).choice === "Present", "Changed vote becomes current.");
assert(getCurrentVoteForSenator(session.id, amaraProfile.id).choice === "No", "Senator A changing vote does not change Senator B's vote.");
assert(
  findVoteRecordsBySessionId(session.id).filter((record) => record.senatorProfileId === mayaProfile.id && record.isCurrent).length === 1,
  "One current vote per senator per vote session.",
);

const quorum = calculateQuorum(session.id);
assert(quorum.quorumRequired === 3, "The four-person sample roll requires a three-Senator simple majority for quorum.");
assert(quorum.quorumMet, "All three submitted non-Chair ballots satisfy quorum for the four-person sample roll.");

const closed = closeVoteSession({ user: luisUser, voteSessionId: session.id });
assert(closed.ok, "Authorized operator can close vote.");
assert(closed.voteSession.status === "Closed", "Closing vote locks records by closing the session.");
assert(closed.bill.status === "Failed", "Tie fails under MVP result calculation.");
assert(!castVote({ user: mayaUser, voteSessionId: session.id, choice: "Yes" }).ok, "Vote cannot be cast after close.");
assert(!changeVote({ user: mayaUser, voteSessionId: session.id, choice: "Yes" }).ok, "Vote cannot be changed after close.");

const totals = calculateVoteTotals(session.id);
assert(totals.yesCount === 0, "Changing Maya from Yes removes the original Yes current vote.");
assert(totals.noCount === 1, "Closing vote calculates No total.");
assert(totals.abstainCount === 0, "Chair's unauthorized ballot is not counted.");
assert(totals.presentCount === 2, "Closing vote calculates Present total.");
assert(closed.voteSession.yesCount === totals.yesCount, "Closed session stores Yes total.");
assert(closed.voteSession.noCount === totals.noCount, "Closed session stores No total.");
assert(closed.voteSession.abstainCount === totals.abstainCount, "Closed session stores Abstain total.");
assert(closed.voteSession.presentCount === totals.presentCount, "Closed session stores Present total.");
assert(closed.finalResult === "Failed", "Abstain and Present do not determine passage; Yes greater than No is required.");

const closedPayload = getPublicClosedVotePayload(session.id);
assert(closedPayload, "Public closed payload exists.");
for (const required of ["yesCount", "noCount", "abstainCount", "presentCount", "finalResult", "rollCall"]) {
  assert(required in closedPayload, `Public closed payload includes ${required}.`);
}
assert(closedPayload.rollCall.some((record) => record.choice === "Present"), "Public closed payload includes roll-call choices.");

const closedPopoutHtml = renderPublicVotePopout({ meeting });
assert(closedPopoutHtml.includes('data-public-vote-status="Closed"'), "Public pop-out closed view renders.");
assert(closedPopoutHtml.includes("<dt>Yes</dt>"), "Public pop-out closed view reveals Yes total.");
assert(closedPopoutHtml.includes("<dt>No</dt>"), "Public pop-out closed view reveals No total.");
assert(closedPopoutHtml.includes("<dt>Abstain</dt>"), "Public pop-out closed view reveals Abstain total.");
assert(closedPopoutHtml.includes("<dt>Present</dt>"), "Public pop-out closed view reveals Present total.");
assert(closedPopoutHtml.includes("Public Roll-Call Record"), "Public pop-out closed view reveals roll-call.");

const controlHtml = renderLiveVotingControlPanel({ user: luisUser, meeting });
assert(controlHtml.includes("Live Voting Control Panel"), "Internal live voting control panel renders.");
const senatorHtml = renderSenatorVotingScreen({ user: mayaUser });
assert(senatorHtml.includes("No Live Vote Open") || senatorHtml.includes("Senator Voting"), "Senator voting screen renders after close.");
const agendaHtml = renderMeetingAgenda({ user: luisUser });
assert(agendaHtml.includes("Vote Closed"), "Meeting agenda shows closed vote status.");
assert(!agendaHtml.includes("<dt>Yes</dt>"), "Agenda does not show final totals while integrating vote status.");
const billDetailHtml = renderBillDetail({ user: luisUser, selectedBillId: bill.id });
assert(billDetailHtml.includes("Vote Closed"), "Bill detail shows closed vote section.");
assert(billDetailHtml.includes("Failed"), "Bill detail shows final result placeholder.");

assert(
  !findStatusEventsByBillId(bill.id).some((event) => event.toStatus === "Public Record Published"),
  "No Public Record Published status is created in Milestone 5.",
);
assert(!bills.some((item) => item.status === "Public Record Published"), "No bill is moved to Public Record Published in Milestone 5.");

if (failures.length) {
  console.error("Milestone 5 validation failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Milestone 5 validation passed.");
