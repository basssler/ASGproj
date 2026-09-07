import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderMeetingAgenda, renderLegislativeAgendaControls } from "../components/meetings/meeting-agenda.js";
import { renderCommitteeReportPage } from "../components/committees/committee-report-page.js";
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
    sponsorSenatorProfileId: "senator-amara",
    plainEnglishSummary: `${title} validation summary.`,
    documentUrl: "https://example.edu/validation-agenda",
    citationsConfirmed: true,
    undergraduateScopeConfirmed: true,
    submissionMethod: "Online platform",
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
assert(reviewQueueHtml.includes('data-testid="chair-review-panel"'), "Chair return/defer panel exists in review queue.");

const rejectionDraft = createBillDraft({
  user: userById("user-senator-maya"),
  senatorProfile: findSenatorByUserId("user-senator-maya"),
  title: "Validation M4 Rejection Bill",
  billType: "Resolution",
  sponsorSenatorProfileId: "senator-amara",
  plainEnglishSummary: "Validation rejection path.",
  documentUrl: "https://example.edu/validation-rejection",
  citationsConfirmed: true,
  undergraduateScopeConfirmed: true,
  submissionMethod: "Online platform",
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

const scheduleControlsHtml = renderLegislativeAgendaControls({ user: luisUser, selectedBill: acceptedBill });
assert(scheduleControlsHtml.includes('data-form="schedule-first-reading"'), "First Reading scheduling should use an explicit meeting/date form.");
assert(scheduleControlsHtml.includes('name="meetingId"'), "First Reading scheduling form should require a selected meeting/date.");
assert(!scheduleControlsHtml.includes('data-action="schedule-first-reading"'), "First Reading scheduling should not silently use a one-click next-meeting action.");

const scheduleFirst = scheduleFirstReading({
  user: luisUser,
  billId: acceptedBill.id,
  meetingId: "meeting-2026-09-08",
});
assert(scheduleFirst.ok, "Accepted bill can be scheduled for First Reading.");
assert(scheduleFirst.bill.status === "Scheduled for First Reading", "Scheduled First Reading status should be set.");
assert(Boolean(scheduleFirst.agendaItem), "Scheduling First Reading should create agenda item.");

if (wrongStatusBill) {
  const wrongSchedule = scheduleFirstReading({
    user: luisUser,
    billId: wrongStatusBill.id,
    meetingId: "meeting-2026-09-08",
  });
  assert(!wrongSchedule.ok, "Bill not Accepted for First Reading cannot be scheduled for First Reading.");
}

const completed = completeFirstReading({ user: luisUser, billId: acceptedBill.id });
assert(completed.ok, "Scheduled First Reading can be completed.");
assert(completed.bill.status === "First Reading Completed", "First Reading completion should update status.");

const referralControlsHtml = renderLegislativeAgendaControls({ user: luisUser, selectedBill: acceptedBill });
assert(referralControlsHtml.includes('name="committeeId"'), "Chair can select committee during referral.");
assert(referralControlsHtml.includes("Academics"), "Referral dropdown should list the adopted Academics standing committee.");

const referred = referBillToCommittee({
  user: luisUser,
  billId: acceptedBill.id,
  committeeId: "committee-academics",
});
assert(referred.ok, "Chair can refer bill to committee after First Reading.");
assert(referred.bill.status === "Committee Report Pending", "Committee Report Pending status appears after referral.");
assert(referred.bill.assignedCommitteeId === "committee-academics", "Selected referral committee should be assigned to the bill.");

const noReportSchedule = scheduleSecondReadingVote({
  user: luisUser,
  billId: acceptedBill.id,
  meetingId: "meeting-2026-09-08",
  motionText: "Motion to pass validation bill.",
  billRevisionId: acceptedBill.currentRevisionId,
  committeeReportId: "missing-report",
});
assert(!noReportSchedule.ok, "Committee report is required before scheduling Second Reading/vote.");

for (const recommendation of ["Pass", "Pass with Amendments", "Do Not Pass", "Hold"]) {
  assert(COMMITTEE_RECOMMENDATIONS.includes(recommendation), `Recommendation supported: ${recommendation}`);
}

const heldBill = acceptedBillFixture("Validation Committee Hold Bill");
scheduleFirstReading({ user: luisUser, billId: heldBill.id, meetingId: "meeting-2026-09-08" });
completeFirstReading({ user: luisUser, billId: heldBill.id });
referBillToCommittee({ user: luisUser, billId: heldBill.id, committeeId: "committee-campus-life" });
const heldReport = submitCommitteeReport({
  user: committeeChairUser,
  billId: heldBill.id,
  recommendation: "Hold",
  reportText: "The committee requests more time.",
  rationale: "Additional student feedback is required.",
  recommendationWasUnanimous: true,
  majorityReport: "The committee unanimously requests a time-limited hold.",
  holdReason: "Additional student feedback is required.",
  requiredAction: "Complete the scheduled student listening session.",
  reportByMeetingId: "meeting-2026-09-08",
});
assert(heldReport.ok, "A complete Hold recommendation should be recorded.");
assert(heldBill.status === "Committee Report Pending", "A Hold must keep the bill in Committee Report Pending.");
assert(!heldBill.committeeReportId, "A Hold must not satisfy the final committee report prerequisite.");
assert(
  !scheduleSecondReadingVote({
    user: luisUser,
    billId: heldBill.id,
    meetingId: "meeting-2026-09-08",
    motionText: "Motion to pass the held bill.",
    billRevisionId: heldBill.currentRevisionId,
    committeeReportId: heldReport.report.id,
  }).ok,
  "A Hold recommendation must not unlock Second Reading/vote scheduling.",
);

const wrongCommitteeReport = submitCommitteeReport({
  user: committeeChairUser,
  billId: acceptedBill.id,
  reportTitle: "Wrong Committee Report",
  recommendation: "Pass",
  reportText: "Wrong committee chair should fail.",
});
assert(!wrongCommitteeReport.ok, "Wrong committee chair cannot submit report.");

const reportFormHtml = renderCommitteeReportPage({ user: academicChairUser, bill: acceptedBill });
assert(reportFormHtml.includes('name="rationale"'), "Committee report form should collect the committee rationale.");
assert(reportFormHtml.includes('name="majorityReport"'), "Committee report form should collect a written majority report.");
assert(reportFormHtml.includes('name="minorityReport"'), "Committee report form should support a written minority report.");
assert(reportFormHtml.includes('data-hold-fields'), "Committee report form should collect the required Hold follow-up record.");
assert(reportFormHtml.includes('name="committeeYesCount"'), "Committee report form should collect Yes totals.");
assert(reportFormHtml.includes('name="committeeNoCount"'), "Committee report form should collect No totals.");
assert(reportFormHtml.includes('name="committeeAbstainCount"'), "Committee report form should collect Abstain totals.");

const report = submitCommitteeReport({
  user: academicChairUser,
  billId: acceptedBill.id,
  meetingId: "meeting-2026-05-21",
  reportTitle: "Validation Agenda Report",
  recommendation: "Pass",
  committeeYesCount: 3,
  committeeNoCount: 1,
  committeeAbstainCount: 1,
  reportText: "The committee recommends passage.",
  rationale: "The proposal is ready for Senate consideration.",
  recommendationWasUnanimous: false,
  majorityReport: "A majority recommends passage.",
  minorityReport: "The minority recommends additional study.",
  amendmentsSummary: "No amendments recommended.",
});
assert(report.ok, "Committee chair for selected committee can submit report.");
assert(report.bill.status === "Committee Report Submitted", "Report submission should update status.");
assert(report.report.committeeYesCount === 3 && report.report.committeeNoCount === 1 && report.report.committeeAbstainCount === 1, "Committee report records committee vote totals.");

const missingMotion = scheduleSecondReadingVote({
  user: luisUser,
  billId: acceptedBill.id,
  meetingId: "meeting-2026-09-08",
  motionText: "",
  billRevisionId: acceptedBill.currentRevisionId,
  committeeReportId: report.report.id,
});
assert(!missingMotion.ok, "Scheduling vote requires motion text.");

const missingReportReference = scheduleSecondReadingVote({
  user: luisUser,
  billId: acceptedBill.id,
  meetingId: "meeting-2026-09-08",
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
  meetingId: "meeting-2026-09-08",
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
assert(agendaHtml.includes("Old Business"), "Agenda should place continuing readings and reports under Old Business.");
assert(agendaHtml.includes("New Business"), "Agenda should place new First Readings under New Business.");
assert(!agendaHtml.includes('data-agenda-section="First Readings"'), "Agenda should not invent a separate First Readings section.");
assert(!agendaHtml.includes('data-agenda-section="Committee Reports"'), "Agenda should not invent a separate Committee Reports section.");
assert(agendaHtml.includes("Validation Agenda Report"), "Submitted committee report appears on agenda.");
assert(agendaHtml.includes("Recommendation"), "Agenda committee report item should show recommendation.");
assert(agendaHtml.includes("Second Reading / Vote"), "Agenda should identify a Second Reading/vote item inside Old Business.");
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
