import { isChairOfSenate, isPublicViewer } from "./permissions.js";
import { auditLogs } from "./mock/audit-logs.js";
import { findAgendaItemsByBillId } from "./mock/agenda-items.js";
import { findBillById } from "./mock/bills.js";
import { billStatusEvents } from "./mock/bill-status-events.js";
import { findRevisionById } from "./mock/bill-revisions.js";
import { findMembershipBySenatorId } from "./mock/committee-memberships.js";
import { findCommitteeById } from "./mock/committees.js";
import { findCommitteeReportById } from "./mock/committee-reports.js";
import { findMeetingById } from "./mock/meetings.js";
import { senators, findSenatorByUserId, findSenatorById } from "./mock/senators.js";
import { findCurrentVoteRecord, findVoteRecordsBySessionId, voteRecords } from "./mock/vote-records.js";
import { findVoteSessionById, voteSessions } from "./mock/vote-sessions.js";

export const VOTE_CHOICES = ["Yes", "No", "Abstain", "Present"];
export const VOTE_SESSION_STATUSES = ["Pending", "Open", "Closed"];

export function calculateQuorumRequired(senatorsOnRoll) {
  return Math.floor(Number(senatorsOnRoll || 0) / 2) + 1;
}

export function getPendingVoteSessions() {
  return voteSessions.filter((session) => session.status === "Pending");
}

export function getVoteSessionsByStatus() {
  return {
    pending: voteSessions.filter((session) => session.status === "Pending"),
    open: voteSessions.filter((session) => session.status === "Open"),
    closed: voteSessions.filter((session) => session.status === "Closed"),
  };
}

export function getOpenVoteSession() {
  return voteSessions.find((session) => session.status === "Open") || null;
}

export function openVoteSession({ user, voteSessionId, timerSeconds } = {}) {
  const session = findVoteSessionById(voteSessionId);
  if (!session) return failure("Vote session not found.");
  const bill = findBillById(session.billId);
  if (!canCurrentUserOpenVote(user, session)) return failure("Only the Chair of Senate can open a vote.");
  if (session.status !== "Pending") return failure("Vote can only open from Pending.");
  if (!bill || bill.status !== "Scheduled for Second Reading / Vote") {
    return failure("Vote can only open when the bill is Scheduled for Second Reading / Vote.");
  }
  if (!bill.committeeReportId || !findCommitteeReportById(bill.committeeReportId)) {
    return failure("Committee report is required before opening a vote.");
  }
  if (!session.motionText?.trim()) return failure("Motion text is required before opening a vote.");

  const now = new Date().toISOString();
  const fromStatus = bill.status;
  session.status = "Open";
  session.openedByUserId = user.id;
  session.openedAt = now;
  session.timerSeconds = Number.isFinite(Number(timerSeconds)) ? Number(timerSeconds) : session.timerSeconds;
  session.updatedAt = now;

  bill.status = "Live Vote Open";
  bill.updatedAt = now;
  updateAgendaItemStatus(session, "Open");
  addStatusEvent({
    billId: bill.id,
    fromStatus,
    toStatus: "Live Vote Open",
    actorUserId: user.id,
    reason: "Live vote opened.",
    notes: `Vote session ${session.id} opened for the scheduled motion.`,
  });
  addAuditLog({
    actorUserId: user.id,
    actionType: "vote.opened",
    entityType: "VoteSession",
    entityId: session.id,
    oldValue: "Pending",
    newValue: "Open",
    reason: "Vote opened by authorized operator.",
    metadata: { billId: bill.id, placeholder: true },
  });
  return success({ voteSession: session, bill });
}

export function closeVoteSession({ user, voteSessionId } = {}) {
  const session = findVoteSessionById(voteSessionId);
  if (!session) return failure("Vote session not found.");
  const bill = findBillById(session.billId);
  if (!canCurrentUserCloseVote(user, session)) return failure("Only the Chair of Senate can close a vote.");
  if (session.status !== "Open") return failure("Only an open vote can be closed.");

  const now = new Date().toISOString();
  const totals = calculateVoteTotals(session.id);
  const quorum = calculateQuorum(session.id);
  const finalResult = calculateFinalResult({ ...totals, quorumMet: quorum.quorumMet });
  const fromStatus = bill?.status || "Live Vote Open";

  session.status = "Closed";
  session.closedByUserId = user.id;
  session.closedAt = now;
  session.quorumRequired = quorum.quorumRequired;
  session.quorumMet = quorum.quorumMet;
  session.yesCount = totals.yesCount;
  session.noCount = totals.noCount;
  session.abstainCount = totals.abstainCount;
  session.presentCount = totals.presentCount;
  session.finalResult = finalResult;
  session.updatedAt = now;

  if (bill) {
    bill.status = "Vote Closed";
    bill.finalResult = finalResult;
    bill.updatedAt = now;
    addStatusEvent({
      billId: bill.id,
      fromStatus,
      toStatus: "Vote Closed",
      actorUserId: user.id,
      reason: "Live vote closed.",
      notes: `Vote session ${session.id} closed and records locked.`,
    });
    const finalStatus = finalResult === "Passed" ? "Passed" : finalResult === "Failed" ? "Failed" : "Other Final Result";
    bill.status = finalStatus;
    bill.updatedAt = now;
    addStatusEvent({
      billId: bill.id,
      fromStatus: "Vote Closed",
      toStatus: finalStatus,
      actorUserId: "system",
      reason: "Final vote result calculated after the vote closed.",
      notes: `Final result: ${finalResult}. Public publication is a separate audited action.`,
    });
  }
  updateAgendaItemStatus(session, "Closed");
  addAuditLog({
    actorUserId: user.id,
    actionType: "vote.closed",
    entityType: "VoteSession",
    entityId: session.id,
    oldValue: "Open",
    newValue: "Closed",
    reason: "Vote closed and totals calculated.",
    metadata: { billId: session.billId, totals, finalResult, placeholder: true },
  });
  return success({ voteSession: session, bill, totals, finalResult });
}

export function castVote({ user, voteSessionId, choice } = {}) {
  const session = findVoteSessionById(voteSessionId);
  if (!session) return failure("Vote session not found.");
  const blockedReason = getVotingBlockedReason(user, session);
  if (blockedReason) return failure(blockedReason);
  if (!VOTE_CHOICES.includes(choice)) return failure("Vote choice must be Yes, No, Abstain, or Present.");

  const senatorProfile = findSenatorByUserId(user.id);
  const existing = getCurrentVoteForSenator(session.id, senatorProfile.id);
  if (existing) return changeVote({ user, voteSessionId, choice });

  const now = new Date().toISOString();
  const record = {
    id: `vote-record-${session.id}-${senatorProfile.id}-${Date.now()}`,
    voteSessionId: session.id,
    senatorProfileId: senatorProfile.id,
    choice,
    isCurrent: true,
    submittedAt: now,
    updatedAt: now,
    correctedByUserId: null,
    correctionReason: null,
  };
  voteRecords.push(record);
  session.updatedAt = now;
  return success({ voteRecord: record, voteSession: session });
}

export function changeVote({ user, voteSessionId, choice } = {}) {
  const session = findVoteSessionById(voteSessionId);
  if (!session) return failure("Vote session not found.");
  const blockedReason = getVotingBlockedReason(user, session);
  if (blockedReason) return failure(blockedReason);
  if (!VOTE_CHOICES.includes(choice)) return failure("Vote choice must be Yes, No, Abstain, or Present.");

  const senatorProfile = findSenatorByUserId(user.id);
  const existing = getCurrentVoteForSenator(session.id, senatorProfile.id);
  if (!existing) return castVote({ user, voteSessionId, choice });

  const now = new Date().toISOString();
  existing.choice = choice;
  existing.updatedAt = now;
  session.updatedAt = now;
  return success({ voteRecord: existing, voteSession: session });
}

export function getCurrentVoteForSenator(voteSessionId, senatorProfileId) {
  return findCurrentVoteRecord(voteSessionId, senatorProfileId);
}

export function getSubmittedVoteCount(voteSessionId) {
  return findVoteRecordsBySessionId(voteSessionId).filter((record) => record.isCurrent).length;
}

export function getParticipationStatus(voteSessionId) {
  const submittedSenatorIds = new Set(
    findVoteRecordsBySessionId(voteSessionId)
      .filter((record) => record.isCurrent)
      .map((record) => record.senatorProfileId),
  );
  return getEligibleSenators().map((senator) => ({
    senatorProfileId: senator.id,
    displayName: `${senator.firstName} ${senator.lastName}`,
    constituency: senator.constituency,
    submitted: submittedSenatorIds.has(senator.id),
  }));
}

export function calculateQuorum(voteSessionId) {
  const session = findVoteSessionById(voteSessionId);
  const eligibleCount = getEligibleSenators().length;
  const quorumRequired = session?.quorumRequired || calculateQuorumRequired(eligibleCount);
  const participatingCount = getSubmittedVoteCount(voteSessionId);
  return {
    quorumRequired,
    participatingCount,
    quorumMet: participatingCount >= quorumRequired,
  };
}

export function calculateVoteTotals(voteSessionId) {
  const totals = {
    yesCount: 0,
    noCount: 0,
    abstainCount: 0,
    presentCount: 0,
  };
  for (const record of findVoteRecordsBySessionId(voteSessionId).filter((item) => item.isCurrent)) {
    if (record.choice === "Yes") totals.yesCount += 1;
    if (record.choice === "No") totals.noCount += 1;
    if (record.choice === "Abstain") totals.abstainCount += 1;
    if (record.choice === "Present") totals.presentCount += 1;
  }
  return totals;
}

export function calculateFinalResult({ yesCount, noCount, quorumMet }) {
  if (!quorumMet) return "Failed";
  return yesCount > noCount ? "Passed" : "Failed";
}

export function getPublicOpenVotePayload(voteSessionId) {
  const session = findVoteSessionById(voteSessionId);
  if (!session || session.status !== "Open") return null;
  const bill = findBillById(session.billId);
  const quorum = calculateQuorum(session.id);
  return {
    voteSessionId: session.id,
    status: session.status,
    motionText: session.motionText,
    motionType: session.motionType,
    billId: bill?.billNumber || session.billId,
    billTitle: bill?.title || "Untitled bill",
    quorumRequired: quorum.quorumRequired,
    participatingCount: quorum.participatingCount,
    submittedCount: getSubmittedVoteCount(session.id),
    timerSeconds: session.timerSeconds,
    openedAt: session.openedAt,
  };
}

export function getPublicClosedVotePayload(voteSessionId) {
  const session = findVoteSessionById(voteSessionId);
  if (!session || session.status !== "Closed") return null;
  const bill = findBillById(session.billId);
  const quorum = calculateQuorum(session.id);
  const totals = calculateVoteTotals(session.id);
  return {
    voteSessionId: session.id,
    status: session.status,
    motionText: session.motionText,
    motionType: session.motionType,
    billId: bill?.billNumber || session.billId,
    billTitle: bill?.title || "Untitled bill",
    quorumRequired: quorum.quorumRequired,
    participatingCount: quorum.participatingCount,
    quorumMet: session.quorumMet ?? quorum.quorumMet,
    timerSeconds: session.timerSeconds,
    closedAt: session.closedAt,
    finalResult: session.finalResult,
    ...totals,
    rollCall: findVoteRecordsBySessionId(session.id)
      .filter((record) => record.isCurrent)
      .map((record) => {
        const senator = findSenatorById(record.senatorProfileId);
        const committee = senator ? findCommitteeBySenator(senator.id) : null;
        return {
          senatorProfileId: record.senatorProfileId,
          displayName: senator ? `${senator.firstName} ${senator.lastName}` : record.senatorProfileId,
          constituency: senator?.constituency || "Unknown",
          committee: committee?.name || "No committee",
          choice: record.choice,
          submittedAt: record.submittedAt,
        };
      }),
  };
}

export function canCurrentUserOpenVote(user, voteSession) {
  return Boolean(user && voteSession && isChairOfSenate(user));
}

export function canCurrentUserCloseVote(user, voteSession) {
  return Boolean(user && voteSession && isChairOfSenate(user));
}

export function canCurrentUserVote(user, voteSession) {
  return getVotingBlockedReason(user, voteSession) === null;
}

export function getVotingBlockedReason(user, voteSession) {
  if (!voteSession) return "No open vote session is selected.";
  if (voteSession.status === "Pending") return "This vote has not opened yet.";
  if (voteSession.status === "Closed") return "This vote is closed.";
  if (voteSession.status !== "Open") return "No open vote session is selected.";
  if (!user) return "No senator profile found for this user.";
  if (isPublicViewer(user)) return "Public viewers cannot vote.";
  const senatorProfile = findSenatorByUserId(user.id);
  if (!senatorProfile) return "No senator profile found for this user.";
  if (senatorProfile.activeStatus !== "active") return "Inactive senators are not eligible to vote.";
  if (!senatorProfile.votingEligible) return "Inactive senators are not eligible to vote.";
  if (isChairOfSenate(user) && !voteSession.chairVoteAuthorized) {
    return "The Chair of Senate may vote only to break or cause a tie, except by secret ballot.";
  }
  const bill = findBillById(voteSession.billId);
  if (bill && !["Live Vote Open", "Passed", "Failed", "Other Final Result"].includes(bill.status) && voteSession.status === "Open") {
    return "No open vote session is selected.";
  }
  return null;
}

export function canCurrentUserViewInternalVoteControls(user) {
  return Boolean(user && isChairOfSenate(user));
}

export function getVoteSessionContext(voteSessionId) {
  const session = findVoteSessionById(voteSessionId);
  if (!session) return null;
  const bill = findBillById(session.billId);
  return {
    voteSession: session,
    bill,
    revision: findRevisionById(session.billRevisionId),
    report: findCommitteeReportById(session.committeeReportId),
    meeting: findMeetingById(session.meetingId),
    quorum: calculateQuorum(session.id),
    submittedCount: getSubmittedVoteCount(session.id),
  };
}

function getEligibleSenators() {
  return senators.filter((senator) => senator.activeStatus === "active" && senator.votingEligible);
}

function findCommitteeBySenator(senatorProfileId) {
  const membership = findMembershipBySenatorId(senatorProfileId);
  return membership ? findCommitteeById(membership.committeeId) : null;
}

function updateAgendaItemStatus(session, status) {
  const agendaItem = findAgendaItemsByBillId(session.billId).find((item) => item.id === session.agendaItemId);
  if (agendaItem) {
    agendaItem.status = status;
    agendaItem.updatedAt = new Date().toISOString();
  }
}

function addStatusEvent({ billId, fromStatus, toStatus, actorUserId, reason, notes }) {
  const now = new Date().toISOString();
  billStatusEvents.push({
    id: `event-${billId}-${slugify(toStatus)}-${Date.now()}-${billStatusEvents.length}`,
    billId,
    fromStatus,
    toStatus,
    actorUserId,
    reason,
    notes,
    createdAt: now,
  });
}

function addAuditLog({ actorUserId, actionType, entityType, entityId, oldValue, newValue, reason, metadata }) {
  auditLogs.push({
    id: `audit-${entityId}-${slugify(actionType)}-${Date.now()}-${auditLogs.length}`,
    actorUserId,
    actionType,
    entityType,
    entityId,
    oldValue,
    newValue,
    reason,
    createdAt: new Date().toISOString(),
    metadata,
  });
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
