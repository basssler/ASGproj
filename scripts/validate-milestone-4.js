import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderMeetingAgenda, renderMilestone4Controls } from "../components/meetings/meeting-agenda.js";
import { renderReviewQueue } from "../components/review/review-queue.js";
import { agendaItems } from "../lib/mock/agenda-items.js";
import { bills } from "../lib/mock/bills.js";
import { findMembershipBySenatorId } from "../lib/mock/committee-memberships.js";
import { COMMITTEE_RECOMMENDATIONS } from "../lib/mock/committee-reports.js";
import { meetings } from "../lib/mock/meetings.js";
import { findSenatorByUserId } from "../lib/mock/senators.js";
import { users } from "../lib/mock/users.js";
import { voteSessions } from "../lib/mock/vote-sessions.js";
import {
  acceptBillForFirstReadingByChair,
  completeFirstReading,
  createBillDraft,
  fileBillByProTempore,
  referBillToCommittee,
  rejectBillForRevisionByChair,
  scheduleFirstReading,
  scheduleSecondReadingVote,
  submitCommitteeReport,
} from "../lib/workflow.js";

const failures = [];

function assert(condition, message) {
  if (!condition) failures.push(message);
}

function userById(userId) {
  return users.find((user) => user.id === userId);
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
  const jacksonUser = userById("user-jackson");
  const draft = createBillDraft({
    user: senatorUser,
    senatorProfile,
    title,
    billType: "Resolution",
    assignedCommitteeId: membership.committeeId,
    plainEnglishSummary: `${title} validation summary.`,
  });
  fileBillByProTempore({ user: jacksonUser, billId: draft.bill.id });
  acceptBillForFirstReadingByChair({ user: luisUser, billId: draft.bill.id });
  return draft.bill;
}

const luisUser = userById("user-luis");
const jacksonUser = userById("user-jackson");
const committeeChairUser = userById("user-senator-maya");
const academicChairUser = userById("user-chair-amara");
const acceptedBill = acceptedBillFixture("Validation Agenda Bill");
const wrongStatusBill = bills.find((bill) => bill.status === "Draft Submitted") || bills.find((bill) => bill.status === "Under Chair Review");

const reviewQueueHtml = renderReviewQueue({ user: luisUser });
assert(reviewQueueHtml.includes('data-testid="chair-rejection-panel"'), "Chair rejection panel/action exists in review queue.");

const rejectionDraft = createBillDraft({
  user: userById("user-senator-maya"),
  senatorProfile: findSenatorByUserId("user-senator-maya"),
  title: "Validation M4 Rejection Bill",
  billType: "Resolution",
  assignedCommitteeId: "committee-student-affairs",
  plainEnglishSummary: "Validation rejection path.",
});
fileBillByProTempore({ user: jacksonUser, billId: rejectionDraft.bill.id });
const rejectWithoutNotes = rejectBillForRevisionByChair({
  user: luisUser,
  billId: rejectionDraft.bill.id,
  rejectionNotes: "",
});
assert(!rejectWithoutNotes.ok, "Reject without notes fails.");
const rejectByProTempore = rejectBillForRevisionByChair({
  user: jacksonUser,
  billId: rejectionDraft.bill.id,
  rejectionNotes: "Jackson should not be able to reject.",
});
assert(!rejectByProTempore.ok, "Pro Tempore cannot reject.");
const rejectWithNotes = rejectBillForRevisionByChair({
  user: luisUser,
  billId: rejectionDraft.bill.id,
  rejectionNotes: "Validation rejection notes.",
});
assert(rejectWithNotes.ok, "Reject with notes succeeds.");

assert(meetings.length > 0, "Meeting mock data should exist.");
assert(
  meetings.every((meeting) =>
    ["id", "title", "meetingDate", "startTime", "location", "status", "agendaPublishedAt", "quorumRequired", "senatorsPresentCount", "createdAt", "updatedAt"].every((field) => field in meeting),
  ),
  "Meeting records should include required fields.",
);
assert(agendaItems.length > 0, "Agenda item mock data should exist.");

const scheduleFirst = scheduleFirstReading({
  user: luisUser,
  billId: acceptedBill.id,
  meetingId: "meeting-2026-05-28",
});
assert(scheduleFirst.ok, "Accepted bill can be scheduled for First Reading.");
assert(scheduleFirst.bill.status === "Scheduled for First Reading", "Scheduled First Reading status should be set.");
assert(Boolean(scheduleFirst.agendaItem), "Scheduling First Reading should create agenda item.");

if (wrongStatusBill) {
  const wrongSchedule = scheduleFirstReading({
    user: luisUser,
    billId: wrongStatusBill.id,
    meetingId: "meeting-2026-05-28",
  });
  assert(!wrongSchedule.ok, "Bill not Accepted for First Reading cannot be scheduled for First Reading.");
}

const completed = completeFirstReading({ user: luisUser, billId: acceptedBill.id });
assert(completed.ok, "Scheduled First Reading can be completed.");
assert(completed.bill.status === "First Reading Completed", "First Reading completion should update status.");

const referralControlsHtml = renderMilestone4Controls({ user: luisUser, selectedBill: acceptedBill });
assert(referralControlsHtml.includes('name="committeeId"'), "Chair can select committee during referral.");
assert(referralControlsHtml.includes("Academic Affairs Committee"), "Referral dropdown should list active committees.");

const referred = referBillToCommittee({
  user: luisUser,
  billId: acceptedBill.id,
  committeeId: "committee-academic-affairs",
});
assert(referred.ok, "Chair can refer bill to committee after First Reading.");
assert(referred.bill.status === "Committee Report Pending", "Committee Report Pending status appears after referral.");
assert(referred.bill.assignedCommitteeId === "committee-academic-affairs", "Selected referral committee should be assigned to the bill.");

const noReportSchedule = scheduleSecondReadingVote({
  user: luisUser,
  billId: acceptedBill.id,
  meetingId: "meeting-2026-05-28",
  motionText: "Motion to pass validation bill.",
  billRevisionId: acceptedBill.currentRevisionId,
  committeeReportId: "missing-report",
});
assert(!noReportSchedule.ok, "Committee report is required before scheduling Second Reading/vote.");

for (const recommendation of ["Pass", "Pass with Amendments", "Do Not Pass", "Hold"]) {
  assert(COMMITTEE_RECOMMENDATIONS.includes(recommendation), `Recommendation supported: ${recommendation}`);
}

const wrongCommitteeReport = submitCommitteeReport({
  user: committeeChairUser,
  billId: acceptedBill.id,
  reportTitle: "Wrong Committee Report",
  recommendation: "Pass",
  reportText: "Wrong committee chair should fail.",
});
assert(!wrongCommitteeReport.ok, "Wrong committee chair cannot submit report.");

const report = submitCommitteeReport({
  user: academicChairUser,
  billId: acceptedBill.id,
  reportTitle: "Validation Agenda Report",
  recommendation: "Pass",
  reportText: "The committee recommends passage.",
  amendmentsSummary: "No amendments recommended.",
});
assert(report.ok, "Committee chair for selected committee can submit report.");
assert(report.bill.status === "Committee Report Submitted", "Report submission should update status.");

const missingMotion = scheduleSecondReadingVote({
  user: luisUser,
  billId: acceptedBill.id,
  meetingId: "meeting-2026-05-28",
  motionText: "",
  billRevisionId: acceptedBill.currentRevisionId,
  committeeReportId: report.report.id,
});
assert(!missingMotion.ok, "Scheduling vote requires motion text.");

const missingReportReference = scheduleSecondReadingVote({
  user: luisUser,
  billId: acceptedBill.id,
  meetingId: "meeting-2026-05-28",
  motionText: "Motion to pass validation bill.",
  billRevisionId: acceptedBill.currentRevisionId,
  committeeReportId: "",
});
assert(!missingReportReference.ok, "Scheduling vote requires committee report reference.");

const beforeAgendaCount = agendaItems.length;
const beforeVoteSessionCount = voteSessions.length;
const scheduledVote = scheduleSecondReadingVote({
  user: luisUser,
  billId: acceptedBill.id,
  meetingId: "meeting-2026-05-28",
  motionText: "Motion to pass validation agenda bill.",
  billRevisionId: acceptedBill.currentRevisionId,
  committeeReportId: report.report.id,
});
assert(scheduledVote.ok, "Bill with submitted committee report can be scheduled for Second Reading/vote.");
assert(scheduledVote.bill.status === "Scheduled for Second Reading / Vote", "Scheduled vote status should be corrected label.");
assert(agendaItems.length === beforeAgendaCount + 1, "Scheduling creates agenda item.");
assert(voteSessions.length === beforeVoteSessionCount + 1, "Scheduling creates pending vote session shell.");
assert(scheduledVote.voteSession.status === "Pending", "Vote session shell should be Pending only.");
assert(!scheduledVote.voteSession.openedAt, "Vote session must not be opened.");

const agendaHtml = renderMeetingAgenda({ user: luisUser });
assert(agendaHtml.includes("First Readings"), "Agenda should show First Readings section.");
assert(agendaHtml.includes("Committee Reports"), "Agenda should show Committee Reports section.");
assert(agendaHtml.includes("Validation Agenda Report"), "Submitted committee report appears on agenda.");
assert(agendaHtml.includes("Recommendation"), "Agenda committee report item should show recommendation.");
assert(agendaHtml.includes("Second Readings / Scheduled Votes"), "Agenda should show Second Reading/Scheduled Votes section.");
assert(agendaHtml.includes("Quorum required"), "Agenda should show quorum requirement.");
assert(agendaHtml.includes("Motion:"), "Agenda should show motion text for scheduled vote items.");

const text = implementationText();
assert(!text.includes("Under Chair/Pro Tempore Review"), "Old joint review status is not used in new mock data or UI.");
assert(text.includes("data-action=\"open-vote\""), "Milestone 5 live voting controls may now exist after M4.");

if (failures.length) {
  console.error("Milestone 4 validation failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Milestone 4 validation passed.");
