import { isAdmin, isChairOfSenate, isProTempore, isSenator } from "./auth.js";
import { all, get, run, serialize, transaction } from "./db.js";
import { badRequest, forbidden, notFound } from "./errors.js";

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

export const COMMITTEE_RECOMMENDATIONS = ["Pass", "Pass with Amendments", "Do Not Pass", "Hold"];

export function listBills(db) {
  return all(db, "SELECT * FROM bills ORDER BY created_at DESC");
}

export function getBillContext(db, billId) {
  const bill = requireBill(db, billId);
  return {
    bill,
    currentRevision: bill.current_revision_id ? get(db, "SELECT * FROM bill_revisions WHERE id = ?", bill.current_revision_id) : null,
    committeeReport: bill.committee_report_id ? get(db, "SELECT * FROM committee_reports WHERE id = ?", bill.committee_report_id) : null,
    timeline: all(db, "SELECT * FROM bill_status_events WHERE bill_id = ? ORDER BY created_at", billId),
    auditLogs: all(db, "SELECT * FROM audit_logs WHERE entity_id = ? ORDER BY created_at", billId),
  };
}

export function submitBillDraft(db, actor, input) {
  return transaction(db, () => {
    const senator = getSenatorByUserId(db, actor.id);
    if (!canSubmitBillDraft(db, actor, senator)) throw forbidden("Only active eligible senators with an assigned committee can submit bill drafts.");
    if (!trim(input.title)) throw badRequest("Bill title is required.");
    if (!input.assignedCommitteeId) throw badRequest("Assigned committee is required.");
    if (!trim(input.plainEnglishSummary)) throw badRequest("Plain-English summary is required.");
    requireActiveCommittee(db, input.assignedCommitteeId);

    const now = nowIso();
    const billId = `bill-${slugify(input.title)}-${Date.now()}`;
    const revisionId = `revision-${slugify(input.title)}-1-${Date.now()}`;
    const billNumber = nextBillNumber(db);
    run(db, "INSERT INTO bills VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", billId, billNumber, input.session || "2025-2026", trim(input.title), input.billType || "Bill", senator.id, input.assignedCommitteeId, "Draft Submitted", revisionId, null, null, null, null, null, now, now);
    run(db, "INSERT INTO bill_revisions VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", revisionId, billId, 1, trim(input.documentUrl) || "Draft document placeholder", trim(input.plainEnglishSummary), "Initial submission.", trim(input.notesToReviewers) || "", actor.id, null, now);
    addStatusEvent(db, { billId, fromStatus: null, toStatus: "Draft Submitted", actorUserId: actor.id, reason: "Bill draft submitted.", notes: "Initial draft created by sponsor." });
    addAuditLog(db, { actorUserId: actor.id, actionType: "bill.draft.submitted", entityType: "Bill", entityId: billId, oldValue: null, newValue: "Draft Submitted", reason: "Bill draft submitted.", metadata: { billRevisionId: revisionId } });
    return getBillContext(db, billId);
  });
}

export function fileBillByProTempore(db, actor, billId) {
  return transaction(db, () => {
    const bill = requireBill(db, billId);
    if (!isProTempore(actor)) throw forbidden("Only the Pro Tempore can file submitted bills in the MVP.");
    if (!["Draft Submitted", "Resubmitted"].includes(bill.status)) throw badRequest("Only submitted or resubmitted drafts can be filed.");
    const filedFrom = bill.status;
    updateBillStatus(db, bill.id, "Filed by Pro Tempore");
    addStatusEvent(db, { billId: bill.id, fromStatus: filedFrom, toStatus: "Filed by Pro Tempore", actorUserId: actor.id, reason: "Pro Tempore received and filed the bill.", notes: "Filed for Chair of Senate review." });
    addAuditLog(db, { actorUserId: actor.id, actionType: "bill.filed.pro_tempore", entityType: "Bill", entityId: bill.id, oldValue: filedFrom, newValue: "Filed by Pro Tempore", reason: "Pro Tempore filing.", metadata: { billRevisionId: bill.current_revision_id } });
    updateBillStatus(db, bill.id, "Under Chair Review");
    addStatusEvent(db, { billId: bill.id, fromStatus: "Filed by Pro Tempore", toStatus: "Under Chair Review", actorUserId: "system", reason: "Filed bill routed to Chair of Senate review.", notes: "The Chair of Senate decides whether to accept or reject for First Reading." });
    return getBillContext(db, bill.id);
  });
}

export function acceptBillForFirstReading(db, actor, billId) {
  return chairReviewTransition(db, actor, billId, "Accepted for First Reading", "bill.review.accepted", "Chair accepted bill for First Reading.", null);
}

export function rejectBillForRevision(db, actor, billId, rejectionNotes) {
  if (!trim(rejectionNotes)) throw badRequest("Rejection notes are required.");
  return chairReviewTransition(db, actor, billId, "Rejected for Revision", "bill.review.rejected", trim(rejectionNotes), trim(rejectionNotes));
}

export function resubmitBillRevision(db, actor, billId, input) {
  return transaction(db, () => {
    const bill = requireBill(db, billId);
    if (bill.status !== "Rejected for Revision") throw badRequest("Only rejected bills can be resubmitted.");
    const senator = getSenatorByUserId(db, actor.id);
    if (!isSenator(actor) || !senator || senator.id !== bill.sponsor_senator_profile_id || senator.active_status !== "active") {
      throw forbidden("Only the sponsor can resubmit this rejected bill.");
    }
    if (!trim(input.plainEnglishSummary)) throw badRequest("Updated summary is required.");
    if (!trim(input.changeSummary)) throw badRequest("Change summary is required.");

    const now = nowIso();
    const count = get(db, "SELECT COUNT(*) AS count FROM bill_revisions WHERE bill_id = ?", bill.id).count;
    const revisionNumber = count + 1;
    const revisionId = `revision-${slugify(bill.title)}-${revisionNumber}-${Date.now()}`;
    run(db, "INSERT INTO bill_revisions VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", revisionId, bill.id, revisionNumber, trim(input.documentUrl) || "Revised draft document placeholder", trim(input.plainEnglishSummary), trim(input.changeSummary), trim(input.notesToReviewers) || "", actor.id, null, now);
    run(db, "UPDATE bills SET current_revision_id = ?, status = ?, updated_at = ? WHERE id = ?", revisionId, "Resubmitted", now, bill.id);
    addStatusEvent(db, { billId: bill.id, fromStatus: bill.status, toStatus: "Resubmitted", actorUserId: actor.id, reason: "Sponsor resubmitted revised draft.", notes: trim(input.changeSummary) });
    addAuditLog(db, { actorUserId: actor.id, actionType: "bill.revision.resubmitted", entityType: "Bill", entityId: bill.id, oldValue: bill.status, newValue: "Resubmitted", reason: trim(input.changeSummary), metadata: { billRevisionId: revisionId } });
    return getBillContext(db, bill.id);
  });
}

export function scheduleFirstReading(db, actor, billId, meetingId) {
  return simpleChairTransitionWithAgenda(db, actor, billId, {
    requiredStatus: "Accepted for First Reading",
    nextStatus: "Scheduled for First Reading",
    meetingId,
    section: "First Readings",
    motionText: "",
    auditAction: "bill.first_reading.scheduled",
    reason: "Scheduled for First Reading.",
    notes: "First Reading scheduled after Chair acceptance.",
    updateSql: "first_reading_meeting_id = ?",
    updateValue: meetingId,
  });
}

export function completeFirstReading(db, actor, billId) {
  return simpleChairTransition(db, actor, billId, "Scheduled for First Reading", "First Reading Completed", "bill.first_reading.completed", "First Reading completed.", "No committee report is required to complete First Reading.");
}

export function referBillToCommittee(db, actor, billId, committeeId) {
  return transaction(db, () => {
    const bill = requireBill(db, billId);
    if (!isChairOfSenate(actor)) throw forbidden("Only the Chair of Senate can refer bills to committee after First Reading.");
    if (bill.status !== "First Reading Completed") throw badRequest("Committee referral requires completed First Reading.");
    if (!committeeId) throw badRequest("Committee referral is required.");
    const committee = requireActiveCommittee(db, committeeId);
    run(db, "UPDATE bills SET assigned_committee_id = ?, status = ?, updated_at = ? WHERE id = ?", committee.id, "Referred to Committee", nowIso(), bill.id);
    addStatusEvent(db, { billId, fromStatus: bill.status, toStatus: "Referred to Committee", actorUserId: actor.id, reason: "Chair referred bill to standing committee.", notes: `Referred to ${committee.name}. Committee review begins after First Reading.` });
    updateBillStatus(db, bill.id, "Committee Report Pending");
    addStatusEvent(db, { billId, fromStatus: "Referred to Committee", toStatus: "Committee Report Pending", actorUserId: "system", reason: "Committee report is pending before Second Reading.", notes: "Committee chair must submit a recommendation before scheduling Second Reading/vote." });
    addAuditLog(db, { actorUserId: actor.id, actionType: "bill.committee.referred", entityType: "Bill", entityId: bill.id, oldValue: bill.status, newValue: "Committee Report Pending", reason: "Chair referral and report-pending transition.", metadata: { committeeId } });
    return getBillContext(db, bill.id);
  });
}

export function submitCommitteeReport(db, actor, billId, input) {
  return transaction(db, () => {
    const bill = requireBill(db, billId);
    if (bill.status !== "Committee Report Pending") throw badRequest("Committee report can only be submitted after committee referral.");
    if (!canSubmitCommitteeReport(db, actor, bill)) throw forbidden("Only the assigned committee chair can submit this committee report.");
    if (!COMMITTEE_RECOMMENDATIONS.includes(input.recommendation)) throw badRequest("Recommendation must be Pass, Pass with Amendments, Do Not Pass, or Hold.");
    if (input.meetingId && !get(db, "SELECT id FROM meetings WHERE id = ?", input.meetingId)) throw badRequest("Committee report meeting must be an existing Senate meeting.");
    const committeeVoteTotals = normalizeCommitteeVoteTotals(input);
    if (!trim(input.reportText)) throw badRequest("Report text is required.");
    if (get(db, "SELECT id FROM committee_reports WHERE bill_id = ?", bill.id)) throw badRequest("A committee report already exists for this bill.");
    const now = nowIso();
    const reportId = `report-${slugify(bill.title)}-${Date.now()}`;
    run(db, "INSERT INTO committee_reports VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", reportId, bill.id, bill.assigned_committee_id, input.meetingId || null, trim(input.reportTitle) || `${bill.title} Committee Report`, input.recommendation, committeeVoteTotals.yes, committeeVoteTotals.no, committeeVoteTotals.abstain, trim(input.reportText), trim(input.amendmentsSummary) || "No amendments recommended.", "submitted", actor.id, now, now, now, now);
    run(db, "UPDATE bills SET committee_report_id = ?, status = ?, updated_at = ? WHERE id = ?", reportId, "Committee Report Submitted", now, bill.id);
    addStatusEvent(db, { billId: bill.id, fromStatus: bill.status, toStatus: "Committee Report Submitted", actorUserId: actor.id, reason: "Committee chair submitted committee report.", notes: `Recommendation: ${input.recommendation}.` });
    addAuditLog(db, { actorUserId: actor.id, actionType: "committee_report.submitted", entityType: "Bill", entityId: bill.id, oldValue: bill.status, newValue: "Committee Report Submitted", reason: "Committee report submitted before Second Reading.", metadata: { committeeReportId: reportId, recommendation: input.recommendation, committeeVoteTotals } });
    return getBillContext(db, bill.id);
  });
}

export function scheduleSecondReadingVote(db, actor, billId, input) {
  return transaction(db, () => {
    const bill = requireBill(db, billId);
    if (!isChairOfSenate(actor)) throw forbidden("Only the Chair of Senate can schedule Second Reading/vote in the MVP.");
    if (bill.status !== "Committee Report Submitted") throw badRequest("Second Reading/vote can only be scheduled after committee report submission.");
    const meeting = requireMeeting(db, input.meetingId);
    if (!trim(input.motionText)) throw badRequest("Motion text is required.");
    const revision = get(db, "SELECT * FROM bill_revisions WHERE id = ? AND bill_id = ?", input.billRevisionId, bill.id);
    if (!revision) throw badRequest("Exact bill revision is required.");
    const report = get(db, "SELECT * FROM committee_reports WHERE id = ? AND bill_id = ?", input.committeeReportId, bill.id);
    if (!report) throw badRequest("Committee report reference is required.");
    const now = nowIso();
    const agendaItem = createAgendaItem(db, input.meetingId, bill.id, "Second Readings / Scheduled Votes", trim(input.motionText), "Scheduled", "Second Reading and vote scheduled after committee report submission.");
    const voteSessionId = `vote-${slugify(bill.title)}-${Date.now()}`;
    run(db, "INSERT INTO vote_sessions VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", voteSessionId, meeting.id, agendaItem.id, bill.id, revision.id, report.id, trim(input.motionText), "Legislation", "Pending", null, null, null, null, null, meeting.quorum_required, null, 0, 0, 0, 0, null, null, now, now);
    run(db, "UPDATE bills SET status = ?, second_reading_meeting_id = ?, updated_at = ? WHERE id = ?", "Scheduled for Second Reading / Vote", meeting.id, now, bill.id);
    addStatusEvent(db, { billId: bill.id, fromStatus: bill.status, toStatus: "Scheduled for Second Reading / Vote", actorUserId: actor.id, reason: "Scheduled for Second Reading and vote.", notes: `Pending vote shell ${voteSessionId} created. Voting is not open.` });
    addAuditLog(db, { actorUserId: actor.id, actionType: "bill.second_reading_vote.scheduled", entityType: "Bill", entityId: bill.id, oldValue: bill.status, newValue: "Scheduled for Second Reading / Vote", reason: "Second Reading/vote scheduled after committee report.", metadata: { meetingId: meeting.id, agendaItemId: agendaItem.id, voteSessionId } });
    return { ...getBillContext(db, bill.id), agendaItem, voteSession: get(db, "SELECT * FROM vote_sessions WHERE id = ?", voteSessionId) };
  });
}

export function correctCommitteeMembership(db, actor, membershipId, input) {
  return transaction(db, () => {
    if (!isAdmin(actor)) throw forbidden("Only Admin can correct committee assignments.");
    if (!trim(input.reason)) throw badRequest("Correction reason is required.");
    const membership = get(db, "SELECT * FROM committee_memberships WHERE id = ?", membershipId);
    if (!membership) throw notFound("Committee membership not found.");
    requireActiveCommittee(db, input.committeeId);
    const now = nowIso();
    const oldValue = { committeeId: membership.committee_id, committeeRole: membership.committee_role, confirmationStatus: membership.confirmation_status };
    const newValue = { committeeId: input.committeeId, committeeRole: input.committeeRole || membership.committee_role, confirmationStatus: input.confirmationStatus || "admin_corrected" };
    run(db, "UPDATE committee_memberships SET committee_id = ?, committee_role = ?, confirmation_status = ?, corrected_by_user_id = ?, correction_reason = ?, updated_at = ? WHERE id = ?", newValue.committeeId, newValue.committeeRole, newValue.confirmationStatus, actor.id, trim(input.reason), now, membership.id);
    addAuditLog(db, { actorUserId: actor.id, actionType: "committee_membership.corrected", entityType: "CommitteeMembership", entityId: membership.id, oldValue: JSON.stringify(oldValue), newValue: JSON.stringify(newValue), reason: trim(input.reason), metadata: { senatorProfileId: membership.senator_profile_id } });
    return get(db, "SELECT * FROM committee_memberships WHERE id = ?", membership.id);
  });
}

function chairReviewTransition(db, actor, billId, nextStatus, auditAction, auditReason, statusNotes) {
  return transaction(db, () => {
    const bill = requireBill(db, billId);
    if (!isChairOfSenate(actor)) throw forbidden(nextStatus === "Rejected for Revision" ? "Only the Chair of Senate can reject drafts for revision." : "Only the Chair of Senate can accept drafts for First Reading.");
    if (bill.status !== "Under Chair Review") throw badRequest(nextStatus === "Rejected for Revision" ? "Only bills under Chair review can be rejected." : "Only bills under Chair review can be accepted.");
    const now = nowIso();
    updateBillStatus(db, bill.id, nextStatus);
    if (nextStatus === "Accepted for First Reading") {
      run(db, "UPDATE bill_revisions SET accepted_for_first_reading_at = ? WHERE id = ?", now, bill.current_revision_id);
    }
    addStatusEvent(db, { billId: bill.id, fromStatus: bill.status, toStatus: nextStatus, actorUserId: actor.id, reason: nextStatus === "Rejected for Revision" ? "Chair returned bill for revision." : "Chair accepted bill for First Reading.", notes: statusNotes || "Accepted draft revision for First Reading." });
    addAuditLog(db, { actorUserId: actor.id, actionType: auditAction, entityType: "Bill", entityId: bill.id, oldValue: bill.status, newValue: nextStatus, reason: auditReason, metadata: { billRevisionId: bill.current_revision_id } });
    return getBillContext(db, bill.id);
  });
}

function simpleChairTransition(db, actor, billId, requiredStatus, nextStatus, auditAction, reason, notes) {
  return transaction(db, () => {
    const bill = requireBill(db, billId);
    if (!isChairOfSenate(actor)) throw forbidden("Only the Chair of Senate can perform this workflow transition.");
    if (bill.status !== requiredStatus) throw badRequest(`${nextStatus} requires ${requiredStatus}.`);
    updateBillStatus(db, bill.id, nextStatus);
    addStatusEvent(db, { billId, fromStatus: bill.status, toStatus: nextStatus, actorUserId: actor.id, reason, notes });
    addAuditLog(db, { actorUserId: actor.id, actionType: auditAction, entityType: "Bill", entityId: bill.id, oldValue: bill.status, newValue: nextStatus, reason, metadata: { billRevisionId: bill.current_revision_id } });
    return getBillContext(db, bill.id);
  });
}

function simpleChairTransitionWithAgenda(db, actor, billId, config) {
  return transaction(db, () => {
    const bill = requireBill(db, billId);
    if (!isChairOfSenate(actor)) throw forbidden("Only the Chair of Senate can schedule First Reading in the MVP.");
    if (bill.status !== config.requiredStatus) throw badRequest("First Reading can only be scheduled after Chair acceptance.");
    requireMeeting(db, config.meetingId);
    const agendaItem = createAgendaItem(db, config.meetingId, bill.id, config.section, config.motionText, "Scheduled", config.notes);
    run(db, `UPDATE bills SET status = ?, ${config.updateSql}, updated_at = ? WHERE id = ?`, config.nextStatus, config.updateValue, nowIso(), bill.id);
    addStatusEvent(db, { billId, fromStatus: bill.status, toStatus: config.nextStatus, actorUserId: actor.id, reason: config.reason, notes: `${config.notes} Agenda item ${agendaItem.id}.` });
    addAuditLog(db, { actorUserId: actor.id, actionType: config.auditAction, entityType: "Bill", entityId: bill.id, oldValue: bill.status, newValue: config.nextStatus, reason: "First Reading scheduled on meeting agenda.", metadata: { meetingId: config.meetingId, agendaItemId: agendaItem.id } });
    return { ...getBillContext(db, bill.id), agendaItem };
  });
}

function canSubmitBillDraft(db, actor, senator) {
  const membership = senator ? get(db, "SELECT * FROM committee_memberships WHERE senator_profile_id = ?", senator.id) : null;
  return Boolean(isSenator(actor) && senator?.active_status === "active" && senator?.voting_eligible && membership?.committee_id);
}

function canSubmitCommitteeReport(db, actor, bill) {
  const senator = getSenatorByUserId(db, actor.id);
  if (!senator) return false;
  const membership = get(db, "SELECT * FROM committee_memberships WHERE senator_profile_id = ?", senator.id);
  return Boolean(membership && membership.committee_role === "chair" && membership.committee_id === bill.assigned_committee_id);
}

function createAgendaItem(db, meetingId, billId, section, motionText, status, notes) {
  const now = nowIso();
  const count = get(db, "SELECT COUNT(*) AS count FROM agenda_items WHERE meeting_id = ? AND section = ?", meetingId, section).count;
  const id = `agenda-${slugify(section)}-${slugify(billId)}-${Date.now()}`;
  run(db, "INSERT INTO agenda_items VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", id, meetingId, billId, section, motionText, count + 1, status, notes, now, now);
  return get(db, "SELECT * FROM agenda_items WHERE id = ?", id);
}

export function requireBill(db, billId) {
  const bill = get(db, "SELECT * FROM bills WHERE id = ?", billId);
  if (!bill) throw notFound("Bill not found.");
  return bill;
}

export function getSenatorByUserId(db, userId) {
  return get(db, "SELECT * FROM senator_profiles WHERE user_id = ?", userId);
}

function requireMeeting(db, meetingId) {
  if (!meetingId) throw badRequest("Meeting is required.");
  const meeting = get(db, "SELECT * FROM meetings WHERE id = ?", meetingId);
  if (!meeting) throw badRequest("Meeting is required.");
  return meeting;
}

function requireActiveCommittee(db, committeeId) {
  const committee = get(db, "SELECT * FROM committees WHERE id = ? AND is_active = 1", committeeId);
  if (!committee) throw badRequest("Committee referral must use an active committee.");
  return committee;
}

function updateBillStatus(db, billId, status) {
  run(db, "UPDATE bills SET status = ?, updated_at = ? WHERE id = ?", status, nowIso(), billId);
}

export function addStatusEvent(db, { billId, fromStatus, toStatus, actorUserId, reason, notes }) {
  run(db, "INSERT INTO bill_status_events VALUES (?, ?, ?, ?, ?, ?, ?, ?)", `event-${billId}-${slugify(toStatus)}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, billId, fromStatus, toStatus, actorUserId, reason, notes, nowIso());
}

export function addAuditLog(db, { actorUserId, actionType, entityType, entityId, oldValue, newValue, reason, metadata }) {
  run(db, "INSERT INTO audit_logs VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", `audit-${entityId}-${slugify(actionType)}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, actorUserId, actionType, entityType, entityId, oldValue, newValue, reason, nowIso(), serialize(metadata));
}

function nextBillNumber(db) {
  const count = get(db, "SELECT COUNT(*) AS count FROM bills").count + 1;
  return `ASG-2026-${String(count).padStart(3, "0")}`;
}

function trim(value) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeCommitteeVoteTotals(input) {
  const yes = Number(input.committeeYesCount || 0);
  const no = Number(input.committeeNoCount || 0);
  const abstain = Number(input.committeeAbstainCount || 0);
  if (![yes, no, abstain].every((value) => Number.isInteger(value) && value >= 0)) {
    throw badRequest("Committee vote totals must be non-negative whole numbers.");
  }
  return { yes, no, abstain };
}

function nowIso() {
  return new Date().toISOString();
}

function slugify(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 48);
}
