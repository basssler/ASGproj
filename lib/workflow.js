import { canSubmitBillEventually, isAdmin, isCommitteeChair, isReviewer, isSenator } from "./permissions.js";
import { auditLogs } from "./mock/audit-logs.js";
import { bills, findBillById, getNextBillNumber } from "./mock/bills.js";
import { billRevisions, findRevisionById, findRevisionsByBillId } from "./mock/bill-revisions.js";
import { billStatusEvents, findStatusEventsByBillId } from "./mock/bill-status-events.js";
import { findMembershipBySenatorId } from "./mock/committee-memberships.js";
import { committeeReports, findCommitteeReportByBillId } from "./mock/committee-reports.js";
import { findSenatorByUserId } from "./mock/senators.js";

export const MILESTONE_2_STATUSES = [
  "Draft Submitted",
  "Under Chair/Pro Tempore Review",
  "Rejected for Revision",
  "Resubmitted",
  "Accepted for First Reading",
  "First Reading Completed",
];

export const ADMIN_REVIEW_DELEGATION_ENABLED = false;
export const ADMIN_FIRST_READING_DELEGATION_ENABLED = false;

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

  routeBillToReview({ bill, actorUserId: "system" });
  return success({ bill, revision });
}

export function routeBillToReview({ bill, actorUserId }) {
  if (!bill || !["Draft Submitted", "Resubmitted"].includes(bill.status)) {
    return failure("Only submitted or resubmitted drafts can be routed to review.");
  }

  const fromStatus = bill.status;
  bill.status = "Under Chair/Pro Tempore Review";
  bill.updatedAt = new Date().toISOString();
  addStatusEvent({
    billId: bill.id,
    fromStatus,
    toStatus: "Under Chair/Pro Tempore Review",
    actorUserId,
    reason: "Routed to Luis and Jackson.",
    notes: "Awaiting Chair of Senate and Pro Tempore review.",
  });

  return success({ bill });
}

export function acceptBillForFirstReading({ user, billId }) {
  const bill = findBillById(billId);
  if (!bill) return failure("Bill not found.");
  if (!canCurrentUserReviewBill(user, bill)) return failure("Only Luis or Jackson can accept drafts for this milestone.");
  if (bill.status !== "Under Chair/Pro Tempore Review") return failure("Only bills under review can be accepted.");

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
    reason: "Accepted for First Reading.",
    notes: "Accepted draft revision for First Reading.",
  });
  addAuditLog({
    actorUserId: user.id,
    actionType: "bill.review.accepted",
    entityId: bill.id,
    oldValue: fromStatus,
    newValue: "Accepted for First Reading",
    reason: "Accepted for First Reading.",
    metadata: { billRevisionId: bill.currentRevisionId, placeholder: true },
  });

  return success({ bill, revision });
}

export function rejectBillForRevision({ user, billId, rejectionNotes }) {
  const bill = findBillById(billId);
  if (!bill) return failure("Bill not found.");
  if (!canCurrentUserReviewBill(user, bill)) return failure("Only Luis or Jackson can reject drafts for this milestone.");
  if (bill.status !== "Under Chair/Pro Tempore Review") return failure("Only bills under review can be rejected.");
  if (!rejectionNotes?.trim()) return failure("Rejection notes are required.");

  const fromStatus = bill.status;
  bill.status = "Rejected for Revision";
  bill.updatedAt = new Date().toISOString();
  addStatusEvent({
    billId: bill.id,
    fromStatus,
    toStatus: "Rejected for Revision",
    actorUserId: user.id,
    reason: "Returned for revision.",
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

  routeBillToReview({ bill, actorUserId: "system" });
  return success({ bill, revision });
}

export function getBillTimeline(billId) {
  return findStatusEventsByBillId(billId);
}

export function createCommitteeReport({ user, billId, reportTitle, recommendation, reportText, amendmentsSummary }) {
  const bill = findBillById(billId);
  if (!bill) return failure("Bill not found.");
  if (!canCurrentUserCreateCommitteeReport(user, bill)) {
    return failure("Committee report editing authority is pending ASG confirmation.");
  }
  if (bill.status !== "Accepted for First Reading") {
    return failure("Committee reports can only be created for bills accepted for First Reading.");
  }
  if (findCommitteeReportByBillId(bill.id)) {
    return failure("A committee report is already attached to this bill.");
  }
  if (!recommendation?.trim()) return failure("Recommendation is required.");
  if (!reportText?.trim()) return failure("Report text is required.");

  const now = new Date().toISOString();
  const report = {
    id: `report-${slugify(bill.title)}-${Date.now()}`,
    billId: bill.id,
    committeeId: bill.assignedCommitteeId,
    reportTitle: reportTitle?.trim() || `${bill.title} Committee Report`,
    recommendation: recommendation.trim(),
    reportText: reportText.trim(),
    amendmentsSummary: amendmentsSummary?.trim() || "No amendments summary provided.",
    status: "submitted",
    submittedByUserId: user.id,
    submittedAt: now,
    attachedToFirstReadingAt: null,
    createdAt: now,
    updatedAt: now,
  };

  committeeReports.push(report);
  addAuditLog({
    actorUserId: user.id,
    actionType: "committee_report.submitted",
    entityId: bill.id,
    oldValue: null,
    newValue: "submitted",
    reason: "Committee report submitted for accepted bill.",
    metadata: { committeeReportId: report.id, placeholder: true },
  });

  return success({ report });
}

export function attachCommitteeReportToBill({ user, billId, reportId }) {
  const bill = findBillById(billId);
  const report = committeeReports.find((item) => item.id === reportId) || null;
  if (!bill) return failure("Bill not found.");
  if (!report) return failure("Committee report not found.");
  if (!canCurrentUserAttachCommitteeReport(user, bill)) {
    return failure("Only Luis or Jackson can attach reports for First Reading in this milestone.");
  }
  if (bill.status !== "Accepted for First Reading") {
    return failure("Report attachment requires a bill accepted for First Reading.");
  }
  if (report.billId !== bill.id) return failure("Report cannot attach to the wrong bill.");
  if (report.committeeId !== bill.assignedCommitteeId) return failure("Report committee must match the bill committee.");

  const fromStatus = report.status;
  const now = new Date().toISOString();
  report.status = "attached";
  report.attachedToFirstReadingAt = now;
  report.updatedAt = now;
  addAuditLog({
    actorUserId: user.id,
    actionType: "committee_report.attached",
    entityId: bill.id,
    oldValue: fromStatus,
    newValue: "attached",
    reason: "Committee report attached for First Reading.",
    metadata: { committeeReportId: report.id, placeholder: true },
  });

  return success({ bill, report });
}

export function completeFirstReading({ user, billId }) {
  const bill = findBillById(billId);
  if (!bill) return failure("Bill not found.");
  if (!canCurrentUserCompleteFirstReading(user, bill)) {
    return failure("Only Luis or Jackson can complete First Reading in this milestone.");
  }
  if (bill.status !== "Accepted for First Reading") {
    return failure("First Reading can only be completed from Accepted for First Reading.");
  }

  const report = findCommitteeReportByBillId(bill.id);
  if (!report) return failure("First Reading cannot be completed without a committee report.");
  if (report.status !== "attached") {
    const attachResult = attachCommitteeReportToBill({ user, billId: bill.id, reportId: report.id });
    if (!attachResult.ok) return attachResult;
  }

  const fromStatus = bill.status;
  bill.status = "First Reading Completed";
  bill.updatedAt = new Date().toISOString();
  addStatusEvent({
    billId: bill.id,
    fromStatus,
    toStatus: "First Reading Completed",
    actorUserId: user.id,
    reason: "First Reading completed with committee report.",
    notes: "Committee report attached and First Reading completed.",
  });
  addAuditLog({
    actorUserId: user.id,
    actionType: "bill.first_reading.completed",
    entityId: bill.id,
    oldValue: fromStatus,
    newValue: "First Reading Completed",
    reason: "First Reading completed with committee report.",
    metadata: { committeeReportId: report.id, placeholder: true },
  });

  return success({ bill, report });
}

export function getCommitteeReportForBill(billId) {
  return findCommitteeReportByBillId(billId);
}

export function canCurrentUserReviewBill(user, bill) {
  if (!bill || bill.status !== "Under Chair/Pro Tempore Review") return false;
  if (isReviewer(user)) return true;
  return Boolean(ADMIN_REVIEW_DELEGATION_ENABLED && isAdmin(user));
}

export function canCurrentUserCreateCommitteeReport(user, bill) {
  if (!user || !bill || user.role === "Public Viewer") return false;
  if (isReviewer(user)) return true;
  if (isCommitteeChair(user)) {
    const senatorProfile = findSenatorByUserId(user.id);
    const membership = senatorProfile ? findMembershipBySenatorId(senatorProfile.id) : null;
    return Boolean(
      membership &&
        membership.committeeRole === "chair" &&
        membership.committeeId === bill.assignedCommitteeId,
    );
  }
  return false;
}

export function canCurrentUserAttachCommitteeReport(user, bill) {
  if (!bill || bill.status !== "Accepted for First Reading") return false;
  if (isReviewer(user)) return true;
  return Boolean(ADMIN_FIRST_READING_DELEGATION_ENABLED && isAdmin(user));
}

export function canCurrentUserCompleteFirstReading(user, bill) {
  if (!bill || bill.status !== "Accepted for First Reading") return false;
  if (isReviewer(user)) return true;
  return Boolean(ADMIN_FIRST_READING_DELEGATION_ENABLED && isAdmin(user));
}

export function canCurrentUserViewRejectedNotes(user, bill) {
  if (!user || !bill || user.role === "Public Viewer") return false;
  if (isReviewer(user) || isAdmin(user)) return true;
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

export function getReviewQueueBills() {
  return bills.filter((bill) => bill.status === "Under Chair/Pro Tempore Review");
}

export function getVisibleBillsForUser(user) {
  if (!user) return [];
  if (user.role === "Public Viewer") {
    return bills.filter((bill) =>
      ["Accepted for First Reading", "First Reading Completed"].includes(bill.status),
    );
  }
  return bills;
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
