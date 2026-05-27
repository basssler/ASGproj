import { isAdmin, isChairOfSenate, isProTempore, isSenator, canSubmitBillEventually } from "./permissions.js";
import { auditLogs } from "./mock/audit-logs.js";
import { agendaItems } from "./mock/agenda-items.js";
import { bills, findBillById, getNextBillNumber } from "./mock/bills.js";
import { billRevisions, findRevisionById, findRevisionsByBillId } from "./mock/bill-revisions.js";
import { billStatusEvents, findStatusEventsByBillId } from "./mock/bill-status-events.js";
import { findCommitteeById, getActiveCommittees } from "./mock/committees.js";
import { findMembershipBySenatorId } from "./mock/committee-memberships.js";
import { committeeReports, findCommitteeReportByBillId, findCommitteeReportById } from "./mock/committee-reports.js";
import { meetings, findMeetingById } from "./mock/meetings.js";
import { findSenatorByUserId } from "./mock/senators.js";
import { voteSessions } from "./mock/vote-sessions.js";

export const BILL_STATUSES = [
  "Draft Submitted",
  "Filed by Pro Tempore",
  "Under Chair Review",
  "Rejected for Revision",
  "Resubmitted",
  "Accepted for First Reading",
  "Scheduled for First Reading",
  "First Reading Completed",
  "Referred to Committee",
  "Committee Report Pending",
  "Committee Report Submitted",
  "Scheduled for Second Reading / Vote",
  "Live Vote Open",
  "Vote Closed",
  "Passed",
  "Failed",
  "Other Final Result",
  "Public Record Published",
];

export const COMMITTEE_RECOMMENDATIONS = [
  "Pass",
  "Pass with Amendments",
  "Do Not Pass",
  "Hold",
];

export function createBillDraft({ user, senatorProfile, title, billType, assignedCommitteeId, plainEnglishSummary, documentUrl, notesToReviewers }) {
  if (!canSubmitBillDraft(user, senatorProfile)) {
    return failure("Only active eligible senators can submit bill drafts in this milestone.");
  }
  if (!title?.trim()) return failure("Bill title is required.");
  if (!senatorProfile?.id) return failure("Sponsor is required.");
  if (!assignedCommitteeId) return failure("Assigned committee is required.");
  if (!plainEnglishSummary?.trim()) return failure("Plain-English summary is required.");

  const now = new Date().toISOString();
  const billId = `bill-${slugify(title)}-${Date.now()}`;
  const revisionId = `revision-${slugify(title)}-1-${Date.now()}`;
  const bill = {
    id: billId,
    billNumber: getNextBillNumber(),
    title: title.trim(),
    billType: billType || "Bill",
    sponsorSenatorProfileId: senatorProfile.id,
    assignedCommitteeId,
    status: "Draft Submitted",
    currentRevisionId: revisionId,
    firstReadingMeetingId: null,
    secondReadingMeetingId: null,
    committeeReportId: null,
    finalResult: null,
    createdAt: now,
    updatedAt: now,
  };
  const revision = {
    id: revisionId,
    billId,
    revisionNumber: 1,
    documentUrl: documentUrl?.trim() || "Draft document placeholder",
    plainEnglishSummary: plainEnglishSummary.trim(),
    changeSummary: "Initial submission.",
    notesToReviewers: notesToReviewers?.trim() || "",
    createdByUserId: user.id,
    acceptedForFirstReadingAt: null,
    createdAt: now,
  };

  bills.push(bill);
  billRevisions.push(revision);
  addStatusEvent({
    billId,
    fromStatus: null,
    toStatus: "Draft Submitted",
    actorUserId: user.id,
    reason: "Bill draft submitted.",
    notes: "Initial draft created by sponsor.",
  });
  return success({ bill, revision });
}

export function fileBillByProTempore({ user, billId }) {
  const bill = findBillById(billId);
  if (!bill) return failure("Bill not found.");
  if (!canCurrentUserFileBill(user, bill)) return failure("Only the Pro Tempore can file submitted bills in the MVP.");
  if (!["Draft Submitted", "Resubmitted"].includes(bill.status)) {
    return failure("Only submitted or resubmitted drafts can be filed.");
  }

  const filedFrom = bill.status;
  bill.status = "Filed by Pro Tempore";
  bill.updatedAt = new Date().toISOString();
  addStatusEvent({
    billId: bill.id,
    fromStatus: filedFrom,
    toStatus: "Filed by Pro Tempore",
    actorUserId: user.id,
    reason: "Pro Tempore received and filed the bill.",
    notes: "Filed for Chair of Senate review.",
  });
  addAuditLog({
    actorUserId: user.id,
    actionType: "bill.filed.pro_tempore",
    entityId: bill.id,
    oldValue: filedFrom,
    newValue: "Filed by Pro Tempore",
    reason: "Pro Tempore filing placeholder.",
    metadata: { billRevisionId: bill.currentRevisionId, placeholder: true },
  });

  const reviewFrom = bill.status;
  bill.status = "Under Chair Review";
  bill.updatedAt = new Date().toISOString();
  addStatusEvent({
    billId: bill.id,
    fromStatus: reviewFrom,
    toStatus: "Under Chair Review",
    actorUserId: "system",
    reason: "Filed bill routed to Chair of Senate review.",
    notes: "The Chair of Senate decides whether to accept or reject for First Reading.",
  });
  return success({ bill });
}

export function acceptBillForFirstReadingByChair({ user, billId }) {
  const bill = findBillById(billId);
  if (!bill) return failure("Bill not found.");
  if (!canCurrentUserAcceptRejectForFirstReading(user, bill)) return failure("Only the Chair of Senate can accept drafts for First Reading.");
  if (bill.status !== "Under Chair Review") return failure("Only bills under Chair review can be accepted.");

  const now = new Date().toISOString();
  const revision = findRevisionById(bill.currentRevisionId);
  const fromStatus = bill.status;
  bill.status = "Accepted for First Reading";
  bill.updatedAt = now;
  if (revision) revision.acceptedForFirstReadingAt = now;

  addStatusEvent({
    billId: bill.id,
    fromStatus,
    toStatus: "Accepted for First Reading",
    actorUserId: user.id,
    reason: "Chair accepted bill for First Reading.",
    notes: "Accepted draft revision for First Reading.",
  });
  addAuditLog({
    actorUserId: user.id,
    actionType: "bill.review.accepted",
    entityId: bill.id,
    oldValue: fromStatus,
    newValue: "Accepted for First Reading",
    reason: "Chair accepted bill for First Reading.",
    metadata: { billRevisionId: bill.currentRevisionId, placeholder: true },
  });
  return success({ bill, revision });
}

export const acceptBillForFirstReading = acceptBillForFirstReadingByChair;

export function rejectBillForRevisionByChair({ user, billId, rejectionNotes }) {
  const bill = findBillById(billId);
  if (!bill) return failure("Bill not found.");
  if (!canCurrentUserAcceptRejectForFirstReading(user, bill)) return failure("Only the Chair of Senate can reject drafts for revision.");
  if (bill.status !== "Under Chair Review") return failure("Only bills under Chair review can be rejected.");
  if (!rejectionNotes?.trim()) return failure("Rejection notes are required.");

  const fromStatus = bill.status;
  bill.status = "Rejected for Revision";
  bill.updatedAt = new Date().toISOString();
  addStatusEvent({
    billId: bill.id,
    fromStatus,
    toStatus: "Rejected for Revision",
    actorUserId: user.id,
    reason: "Chair returned bill for revision.",
    notes: rejectionNotes.trim(),
  });
  addAuditLog({
    actorUserId: user.id,
    actionType: "bill.review.rejected",
    entityId: bill.id,
    oldValue: fromStatus,
    newValue: "Rejected for Revision",
    reason: rejectionNotes.trim(),
    metadata: { billRevisionId: bill.currentRevisionId, placeholder: true },
  });
  return success({ bill });
}

export const rejectBillForRevision = rejectBillForRevisionByChair;

export function resubmitBillRevision({ user, billId, plainEnglishSummary, documentUrl, changeSummary, notesToReviewers }) {
  const bill = findBillById(billId);
  if (!bill) return failure("Bill not found.");
  if (!canCurrentUserResubmitBill(user, bill)) return failure("Only the sponsor can resubmit this rejected bill.");
  if (!plainEnglishSummary?.trim()) return failure("Updated summary is required.");
  if (!changeSummary?.trim()) return failure("Change summary is required.");

  const now = new Date().toISOString();
  const previousRevisions = findRevisionsByBillId(bill.id);
  const nextRevisionNumber = previousRevisions.length + 1;
  const revision = {
    id: `revision-${slugify(bill.title)}-${nextRevisionNumber}-${Date.now()}`,
    billId: bill.id,
    revisionNumber: nextRevisionNumber,
    documentUrl: documentUrl?.trim() || "Revised draft document placeholder",
    plainEnglishSummary: plainEnglishSummary.trim(),
    changeSummary: changeSummary.trim(),
    notesToReviewers: notesToReviewers?.trim() || "",
    createdByUserId: user.id,
    acceptedForFirstReadingAt: null,
    createdAt: now,
  };
  const fromStatus = bill.status;
  billRevisions.push(revision);
  bill.currentRevisionId = revision.id;
  bill.status = "Resubmitted";
  bill.updatedAt = now;
  addStatusEvent({
    billId: bill.id,
    fromStatus,
    toStatus: "Resubmitted",
    actorUserId: user.id,
    reason: "Sponsor resubmitted revised draft.",
    notes: changeSummary.trim(),
  });
  return success({ bill, revision });
}

export function scheduleFirstReading({ user, billId, meetingId }) {
  const bill = findBillById(billId);
  const meeting = findMeetingById(meetingId);
  if (!bill) return failure("Bill not found.");
  if (!meeting) return failure("Meeting is required.");
  if (!canCurrentUserScheduleFirstReading(user, bill)) return failure("Only the Chair of Senate can schedule First Reading in the MVP.");
  if (bill.status !== "Accepted for First Reading") return failure("First Reading can only be scheduled after Chair acceptance.");

  const now = new Date().toISOString();
  const fromStatus = bill.status;
  const agendaItem = createAgendaItem({
    meetingId,
    billId,
    section: "First Readings",
    motionText: "",
    status: "Scheduled",
    notes: "First Reading scheduled after Chair acceptance.",
  });
  bill.status = "Scheduled for First Reading";
  bill.firstReadingMeetingId = meetingId;
  bill.updatedAt = now;
  addStatusEvent({
    billId,
    fromStatus,
    toStatus: "Scheduled for First Reading",
    actorUserId: user.id,
    reason: "Scheduled for First Reading.",
    notes: `${meeting.title} agenda item ${agendaItem.id}.`,
  });
  addAuditLog({
    actorUserId: user.id,
    actionType: "bill.first_reading.scheduled",
    entityId: bill.id,
    oldValue: fromStatus,
    newValue: "Scheduled for First Reading",
    reason: "First Reading scheduled on meeting agenda.",
    metadata: { meetingId, agendaItemId: agendaItem.id, placeholder: true },
  });
  return success({ bill, meeting, agendaItem });
}

export function completeFirstReading({ user, billId }) {
  const bill = findBillById(billId);
  if (!bill) return failure("Bill not found.");
  if (!canCurrentUserCompleteFirstReading(user, bill)) return failure("Only the Chair of Senate can mark First Reading complete in the MVP.");
  if (bill.status !== "Scheduled for First Reading") {
    return failure("First Reading can only be completed after it is scheduled.");
  }

  const fromStatus = bill.status;
  bill.status = "First Reading Completed";
  bill.updatedAt = new Date().toISOString();
  addStatusEvent({
    billId: bill.id,
    fromStatus,
    toStatus: "First Reading Completed",
    actorUserId: user.id,
    reason: "First Reading completed.",
    notes: "No committee report is required to complete First Reading.",
  });
  addAuditLog({
    actorUserId: user.id,
    actionType: "bill.first_reading.completed",
    entityId: bill.id,
    oldValue: fromStatus,
    newValue: "First Reading Completed",
    reason: "First Reading completed without requiring committee report.",
    metadata: { meetingId: bill.firstReadingMeetingId, placeholder: true },
  });
  return success({ bill });
}

export function referBillToCommittee({ user, billId, committeeId }) {
  const bill = findBillById(billId);
  if (!bill) return failure("Bill not found.");
  if (!canCurrentUserReferToCommittee(user, bill)) return failure("Only the Chair of Senate can refer bills to committee after First Reading.");
  if (bill.status !== "First Reading Completed") return failure("Committee referral requires completed First Reading.");
  if (!committeeId) return failure("Committee referral is required.");
  const committee = findCommitteeById(committeeId);
  if (!committee || !committee.isActive) return failure("Committee referral must use an active committee.");

  const referredFrom = bill.status;
  bill.assignedCommitteeId = committeeId;
  bill.status = "Referred to Committee";
  bill.updatedAt = new Date().toISOString();
  addStatusEvent({
    billId,
    fromStatus: referredFrom,
    toStatus: "Referred to Committee",
    actorUserId: user.id,
    reason: "Chair referred bill to standing committee.",
    notes: `Referred to ${committee.name}. Committee review begins after First Reading.`,
  });
  const pendingFrom = bill.status;
  bill.status = "Committee Report Pending";
  bill.updatedAt = new Date().toISOString();
  addStatusEvent({
    billId,
    fromStatus: pendingFrom,
    toStatus: "Committee Report Pending",
    actorUserId: "system",
    reason: "Committee report is pending before Second Reading.",
    notes: "Committee chair must submit a recommendation before scheduling Second Reading/vote.",
  });
  addAuditLog({
    actorUserId: user.id,
    actionType: "bill.committee.referred",
    entityId: bill.id,
    oldValue: referredFrom,
    newValue: "Committee Report Pending",
    reason: "Chair referral and report-pending placeholder.",
    metadata: { committeeId, placeholder: true },
  });
  return success({ bill });
}

export function createCommitteeReport(args) {
  return submitCommitteeReport(args);
}

export function submitCommitteeReport({ user, billId, reportTitle, recommendation, reportText, amendmentsSummary }) {
  const bill = findBillById(billId);
  if (!bill) return failure("Bill not found.");
  if (!canCurrentUserCreateCommitteeReport(user, bill)) return failure("Only the assigned committee chair can submit this committee report.");
  if (bill.status !== "Committee Report Pending") return failure("Committee report can only be submitted after committee referral.");
  if (!COMMITTEE_RECOMMENDATIONS.includes(recommendation)) return failure("Recommendation must be Pass, Pass with Amendments, Do Not Pass, or Hold.");
  if (!reportText?.trim()) return failure("Report text is required.");
  if (findCommitteeReportByBillId(bill.id)) return failure("A committee report already exists for this bill.");

  const now = new Date().toISOString();
  const report = {
    id: `report-${slugify(bill.title)}-${Date.now()}`,
    billId: bill.id,
    committeeId: bill.assignedCommitteeId,
    reportTitle: reportTitle?.trim() || `${bill.title} Committee Report`,
    recommendation,
    reportText: reportText.trim(),
    amendmentsSummary: amendmentsSummary?.trim() || "No amendments recommended.",
    status: "submitted",
    submittedByUserId: user.id,
    submittedAt: now,
    deliveredBeforeSecondReadingAt: now,
    createdAt: now,
    updatedAt: now,
  };
  const fromStatus = bill.status;
  committeeReports.push(report);
  bill.committeeReportId = report.id;
  bill.status = "Committee Report Submitted";
  bill.updatedAt = now;
  addStatusEvent({
    billId: bill.id,
    fromStatus,
    toStatus: "Committee Report Submitted",
    actorUserId: user.id,
    reason: "Committee chair submitted committee report.",
    notes: `Recommendation: ${recommendation}.`,
  });
  addAuditLog({
    actorUserId: user.id,
    actionType: "committee_report.submitted",
    entityId: bill.id,
    oldValue: fromStatus,
    newValue: "Committee Report Submitted",
    reason: "Committee report submitted before Second Reading.",
    metadata: { committeeReportId: report.id, recommendation, placeholder: true },
  });
  return success({ bill, report });
}

export function attachCommitteeReportToBill({ billId, reportId }) {
  const bill = findBillById(billId);
  const report = findCommitteeReportById(reportId);
  if (!bill) return failure("Bill not found.");
  if (!report) return failure("Committee report not found.");
  if (report.billId !== bill.id) return failure("Report cannot attach to the wrong bill.");
  bill.committeeReportId = report.id;
  return success({ bill, report });
}

export function scheduleSecondReadingVote({ user, billId, meetingId, motionText, billRevisionId, committeeReportId }) {
  const bill = findBillById(billId);
  const meeting = findMeetingById(meetingId);
  const revision = findRevisionById(billRevisionId);
  const report = findCommitteeReportById(committeeReportId);
  if (!bill) return failure("Bill not found.");
  if (!meeting) return failure("Meeting is required.");
  if (!canCurrentUserScheduleSecondReadingVote(user, bill)) return failure("Only the Chair of Senate can schedule Second Reading/vote in the MVP.");
  if (bill.status !== "Committee Report Submitted") return failure("Second Reading/vote can only be scheduled after committee report submission.");
  if (!motionText?.trim()) return failure("Motion text is required.");
  if (!revision || revision.billId !== bill.id) return failure("Exact bill revision is required.");
  if (!report || report.billId !== bill.id) return failure("Committee report reference is required.");

  const fromStatus = bill.status;
  const agendaItem = createAgendaItem({
    meetingId,
    billId,
    section: "Second Readings / Scheduled Votes",
    motionText: motionText.trim(),
    status: "Scheduled",
    notes: "Second Reading and vote scheduled after committee report submission.",
  });
  const now = new Date().toISOString();
  const voteSession = {
    id: `vote-${slugify(bill.title)}-${Date.now()}`,
    meetingId,
    agendaItemId: agendaItem.id,
    billId: bill.id,
    billRevisionId: revision.id,
    committeeReportId: report.id,
    motionText: motionText.trim(),
    motionType: "Legislation",
    status: "Pending",
    openedByUserId: null,
    closedByUserId: null,
    openedAt: null,
    closedAt: null,
    timerSeconds: null,
    quorumRequired: meeting.quorumRequired,
    quorumMet: null,
    yesCount: 0,
    noCount: 0,
    abstainCount: 0,
    presentCount: 0,
    finalResult: null,
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  voteSessions.push(voteSession);
  bill.status = "Scheduled for Second Reading / Vote";
  bill.secondReadingMeetingId = meetingId;
  bill.updatedAt = now;
  addStatusEvent({
    billId: bill.id,
    fromStatus,
    toStatus: "Scheduled for Second Reading / Vote",
    actorUserId: user.id,
    reason: "Scheduled for Second Reading and vote.",
    notes: `Pending vote shell ${voteSession.id} created. Voting is not open.`,
  });
  addAuditLog({
    actorUserId: user.id,
    actionType: "bill.second_reading_vote.scheduled",
    entityId: bill.id,
    oldValue: fromStatus,
    newValue: "Scheduled for Second Reading / Vote",
    reason: "Second Reading/vote scheduled after committee report.",
    metadata: { meetingId, agendaItemId: agendaItem.id, voteSessionId: voteSession.id, placeholder: true },
  });
  return success({ bill, meeting, agendaItem, voteSession });
}

export function getBillTimeline(billId) {
  return findStatusEventsByBillId(billId);
}

export function getCommitteeReportForBill(billId) {
  return findCommitteeReportByBillId(billId);
}

export function getReviewQueueBills() {
  return bills.filter((bill) => ["Draft Submitted", "Resubmitted", "Under Chair Review"].includes(bill.status));
}

export function getVisibleBillsForUser(user) {
  if (!user) return [];
  if (user.role === "Public Viewer") {
    return bills.filter((bill) =>
      [
        "Accepted for First Reading",
        "Scheduled for First Reading",
        "First Reading Completed",
        "Committee Report Pending",
        "Committee Report Submitted",
        "Scheduled for Second Reading / Vote",
        "Live Vote Open",
        "Vote Closed",
        "Passed",
        "Failed",
        "Other Final Result",
      ].includes(bill.status),
    );
  }
  return bills;
}

export function getReferralCommittees() {
  return getActiveCommittees();
}

export function canCurrentUserFileBill(user, bill) {
  return Boolean(bill && ["Draft Submitted", "Resubmitted"].includes(bill.status) && isProTempore(user));
}

export function canCurrentUserAcceptRejectForFirstReading(user, bill) {
  return Boolean(bill && bill.status === "Under Chair Review" && isChairOfSenate(user));
}

export const canCurrentUserReviewBill = canCurrentUserAcceptRejectForFirstReading;

export function canCurrentUserScheduleFirstReading(user, bill) {
  return Boolean(bill && bill.status === "Accepted for First Reading" && isChairOfSenate(user));
}

export function canCurrentUserCompleteFirstReading(user, bill) {
  return Boolean(bill && bill.status === "Scheduled for First Reading" && isChairOfSenate(user));
}

export function canCurrentUserReferToCommittee(user, bill) {
  return Boolean(bill && bill.status === "First Reading Completed" && isChairOfSenate(user));
}

export function canCurrentUserCreateCommitteeReport(user, bill) {
  if (!user || !bill || user.role === "Public Viewer") return false;
  const senatorProfile = findSenatorByUserId(user.id);
  const membership = senatorProfile ? findMembershipBySenatorId(senatorProfile.id) : null;
  return Boolean(
    membership &&
      membership.committeeRole === "chair" &&
      membership.committeeId === bill.assignedCommitteeId &&
      bill.status === "Committee Report Pending",
  );
}

export function canCurrentUserScheduleSecondReadingVote(user, bill) {
  return Boolean(bill && bill.status === "Committee Report Submitted" && isChairOfSenate(user));
}

export function canCurrentUserViewRejectedNotes(user, bill) {
  if (!user || !bill || user.role === "Public Viewer") return false;
  if (isChairOfSenate(user) || isProTempore(user) || isAdmin(user)) return true;
  const senatorProfile = findSenatorByUserId(user.id);
  return Boolean(senatorProfile && bill.sponsorSenatorProfileId === senatorProfile.id);
}

export function canCurrentUserResubmitBill(user, bill) {
  if (!isSenator(user) || !bill || bill.status !== "Rejected for Revision") return false;
  const senatorProfile = findSenatorByUserId(user.id);
  return Boolean(
    senatorProfile &&
      senatorProfile.activeStatus === "active" &&
      bill.sponsorSenatorProfileId === senatorProfile.id,
  );
}

export function canSubmitBillDraft(user, senatorProfile) {
  const membership = senatorProfile ? findMembershipBySenatorId(senatorProfile.id) : null;
  return Boolean(canSubmitBillEventually(user, senatorProfile) && membership?.committeeId);
}

function createAgendaItem({ meetingId, billId, section, motionText, status, notes }) {
  const now = new Date().toISOString();
  const sectionItems = agendaItems.filter((item) => item.meetingId === meetingId && item.section === section);
  const item = {
    id: `agenda-${slugify(section)}-${slugify(billId)}-${Date.now()}`,
    meetingId,
    billId,
    section,
    motionText,
    orderIndex: sectionItems.length + 1,
    status,
    notes,
    createdAt: now,
    updatedAt: now,
  };
  agendaItems.push(item);
  return item;
}

function addStatusEvent({ billId, fromStatus, toStatus, actorUserId, reason, notes }) {
  const now = new Date().toISOString();
  const event = {
    id: `event-${billId}-${slugify(toStatus)}-${Date.now()}-${billStatusEvents.length}`,
    billId,
    fromStatus,
    toStatus,
    actorUserId,
    reason,
    notes,
    createdAt: now,
  };
  billStatusEvents.push(event);
  return event;
}

function addAuditLog({ actorUserId, actionType, entityId, oldValue, newValue, reason, metadata }) {
  const entry = {
    id: `audit-${entityId}-${slugify(actionType)}-${Date.now()}-${auditLogs.length}`,
    actorUserId,
    actionType,
    entityType: "Bill",
    entityId,
    oldValue,
    newValue,
    reason,
    createdAt: new Date().toISOString(),
    metadata,
  };
  auditLogs.push(entry);
  return entry;
}

function success(data) {
  return { ok: true, ...data };
}

function failure(error) {
  return { ok: false, error };
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 48);
}
