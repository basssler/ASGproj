import { appendAuditLog } from "./audit.js";
import { isAdmin } from "./permissions.js";
import { BILL_STATUSES, findBillById } from "./mock/bills.js";
import { findCommitteeById } from "./mock/committees.js";
import { findMembershipBySenatorId } from "./mock/committee-memberships.js";
import { findPublicBillRecordById } from "./mock/public-bill-records.js";
import { findSenatorById } from "./mock/senators.js";
import { findVoteSessionById } from "./mock/vote-sessions.js";

export function correctSenatorStatus({ user, senatorProfileId, activeStatus, votingEligible, reason } = {}) {
  if (!isAdmin(user)) return failure("Only Admin users can correct senator status.");
  if (!reason?.trim()) return failure("Correction reason is required.");
  const senator = findSenatorById(senatorProfileId);
  if (!senator) return failure("Senator profile not found.");
  if (!["active", "inactive"].includes(activeStatus)) return failure("Active status must be active or inactive.");

  const oldValue = {
    activeStatus: senator.activeStatus,
    votingEligible: senator.votingEligible,
  };
  const newValue = {
    activeStatus,
    votingEligible: Boolean(votingEligible),
  };
  senator.activeStatus = activeStatus;
  senator.votingEligible = Boolean(votingEligible);
  senator.updatedAt = new Date().toISOString();

  const audit = appendAuditLog({
    actorUserId: user.id,
    actionType: "senator.status.corrected",
    entityType: "SenatorProfile",
    entityId: senator.id,
    oldValue,
    newValue,
    reason,
    metadata: { correctionType: "senator_status" },
  });
  return audit.ok ? success({ senator, auditLog: audit.auditLog }) : audit;
}

export function correctCommitteeAssignment({ user, senatorProfileId, committeeId, reason } = {}) {
  if (!isAdmin(user)) return failure("Only Admin users can correct committee assignments.");
  if (!reason?.trim()) return failure("Correction reason is required.");
  const senator = findSenatorById(senatorProfileId);
  const membership = findMembershipBySenatorId(senatorProfileId);
  const committee = findCommitteeById(committeeId);
  if (!senator || !membership) return failure("Committee membership not found.");
  if (!committee || !committee.isActive) return failure("Committee correction must use an active committee.");

  const oldValue = {
    committeeId: membership.committeeId,
    confirmationStatus: membership.confirmationStatus,
  };
  const newValue = {
    committeeId,
    confirmationStatus: "admin_verified",
  };
  membership.committeeId = committeeId;
  membership.confirmationStatus = "admin_verified";
  membership.correctedByUserId = user.id;
  membership.correctionReason = reason.trim();
  membership.updatedAt = new Date().toISOString();

  const audit = appendAuditLog({
    actorUserId: user.id,
    actionType: "committee_assignment.corrected",
    entityType: "CommitteeMembership",
    entityId: membership.id,
    oldValue,
    newValue,
    reason,
    metadata: { senatorProfileId: senator.id, correctionType: "committee_assignment" },
  });
  return audit.ok ? success({ membership, auditLog: audit.auditLog }) : audit;
}

export function correctBillMetadata({ user, billId, title, sponsorSenatorProfileId, assignedCommitteeId, status, reason } = {}) {
  if (!isAdmin(user)) return failure("Only Admin users can correct bill metadata.");
  if (!reason?.trim()) return failure("Correction reason is required.");
  const bill = findBillById(billId);
  if (!bill) return failure("Bill not found.");
  if (status && !BILL_STATUSES.includes(status)) return failure("Bill status must match the documented status machine.");
  if (sponsorSenatorProfileId && !findSenatorById(sponsorSenatorProfileId)) return failure("Sponsor senator profile not found.");
  if (assignedCommitteeId && !findCommitteeById(assignedCommitteeId)) return failure("Committee not found.");

  const oldValue = {
    title: bill.title,
    sponsorSenatorProfileId: bill.sponsorSenatorProfileId,
    assignedCommitteeId: bill.assignedCommitteeId,
    status: bill.status,
  };
  const newValue = {
    title: title?.trim() || bill.title,
    sponsorSenatorProfileId: sponsorSenatorProfileId || bill.sponsorSenatorProfileId,
    assignedCommitteeId: assignedCommitteeId || bill.assignedCommitteeId,
    status: status || bill.status,
  };
  bill.title = newValue.title;
  bill.sponsorSenatorProfileId = newValue.sponsorSenatorProfileId;
  bill.assignedCommitteeId = newValue.assignedCommitteeId;
  bill.status = newValue.status;
  bill.updatedAt = new Date().toISOString();

  const audit = appendAuditLog({
    actorUserId: user.id,
    actionType: "bill.metadata.corrected",
    entityType: "Bill",
    entityId: bill.id,
    oldValue,
    newValue,
    reason,
    metadata: { correctionType: "bill_metadata" },
  });
  return audit.ok ? success({ bill, auditLog: audit.auditLog }) : audit;
}

export function createClosedVoteCorrectionPlaceholder({ user, voteSessionId, field, correctedValue, reason } = {}) {
  if (!isAdmin(user)) return failure("Only Admin users can create vote correction placeholders.");
  if (!reason?.trim()) return failure("Correction reason is required.");
  const session = findVoteSessionById(voteSessionId);
  if (!session) return failure("Vote session not found.");
  if (session.status !== "Closed") return failure("Only closed votes can receive correction placeholders.");
  if (!field) return failure("Correction field is required.");

  const audit = appendAuditLog({
    actorUserId: user.id,
    actionType: "vote_record.correction_placeholder",
    entityType: "VoteSession",
    entityId: session.id,
    oldValue: { [field]: session[field] ?? null },
    newValue: { [field]: correctedValue ?? null },
    reason,
    metadata: { correctionType: "closed_vote", placeholder: true },
  });
  return audit.ok ? success({ voteSession: session, auditLog: audit.auditLog }) : audit;
}

export function flagPublicRecordCorrection({ user, publicRecordId, reason } = {}) {
  if (!isAdmin(user)) return failure("Only Admin users can flag public record corrections.");
  if (!reason?.trim()) return failure("Correction reason is required.");
  const record = findPublicBillRecordById(publicRecordId);
  if (!record) return failure("Public bill record not found.");

  const audit = appendAuditLog({
    actorUserId: user.id,
    actionType: "public_record.correction_flagged",
    entityType: "PublicBillRecord",
    entityId: record.id,
    oldValue: { correctionFlagged: false, lastCorrectedAt: record.lastCorrectedAt },
    newValue: { correctionFlagged: true, contentEdited: false },
    reason,
    metadata: { billId: record.billId, voteSessionId: record.voteSessionId, correctionType: "public_record", placeholder: true },
  });
  return audit.ok ? success({ publicBillRecord: record, auditLog: audit.auditLog }) : audit;
}

export function exportPublicBillRecordsJson(records) {
  return JSON.stringify(records, null, 2);
}

export function exportAuditLogsJson(logs) {
  return JSON.stringify(logs, null, 2);
}

export function exportSenatorRosterJson(senators) {
  return JSON.stringify(senators, null, 2);
}

function success(data) {
  return { ok: true, ...data };
}

function failure(error) {
  return { ok: false, error };
}
