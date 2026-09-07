import { isAdmin, isChairOfSenate, isPublicViewer } from "./auth.js";
import { all, get, run, transaction } from "./db.js";
import { badRequest, forbidden, notFound } from "./errors.js";
import { addAuditLog, addStatusEvent, getSenatorByUserId, requireBill } from "./workflow-service.js";

export const VOTE_CHOICES = ["Yes", "No", "Abstain", "Present"];

export function calculateQuorumRequired(senatorsOnRoll) {
  return Math.floor(Number(senatorsOnRoll || 0) / 2) + 1;
}

export function listVoteSessions(db) {
  return all(db, "SELECT * FROM vote_sessions ORDER BY created_at DESC");
}

export function openVoteSession(db, actor, voteSessionId, input = {}) {
  return transaction(db, () => {
    const session = requireVoteSession(db, voteSessionId);
    const bill = requireBill(db, session.bill_id);
    if (!isChairOfSenate(actor)) throw forbidden("Only the Chair of Senate can open a vote in Milestone 5.");
    if (session.status !== "Pending") throw badRequest("Vote can only open from Pending.");
    if (bill.status !== "Scheduled for Second Reading / Vote") throw badRequest("Vote can only open when the bill is Scheduled for Second Reading / Vote.");
    if (!bill.committee_report_id || !get(db, "SELECT id FROM committee_reports WHERE id = ?", bill.committee_report_id)) throw badRequest("Committee report is required before opening a vote.");
    if (!session.motion_text?.trim()) throw badRequest("Motion text is required before opening a vote.");
    const now = nowIso();
    const timerSeconds = Number.isFinite(Number(input.timerSeconds)) ? Number(input.timerSeconds) : session.timer_seconds;
    run(db, "UPDATE vote_sessions SET status = ?, opened_by_user_id = ?, opened_at = ?, timer_seconds = ?, updated_at = ? WHERE id = ?", "Open", actor.id, now, timerSeconds, now, session.id);
    run(db, "UPDATE bills SET status = ?, updated_at = ? WHERE id = ?", "Live Vote Open", now, bill.id);
    run(db, "UPDATE agenda_items SET status = ?, updated_at = ? WHERE id = ?", "Open", now, session.agenda_item_id);
    addStatusEvent(db, { billId: bill.id, fromStatus: bill.status, toStatus: "Live Vote Open", actorUserId: actor.id, reason: "Live vote opened.", notes: `Vote session ${session.id} opened for the scheduled motion.` });
    addAuditLog(db, { actorUserId: actor.id, actionType: "vote.opened", entityType: "VoteSession", entityId: session.id, oldValue: "Pending", newValue: "Open", reason: "Vote opened by authorized operator.", metadata: { billId: bill.id } });
    return getVoteSessionContext(db, session.id);
  });
}

export function closeVoteSession(db, actor, voteSessionId) {
  return transaction(db, () => {
    const session = requireVoteSession(db, voteSessionId);
    const bill = requireBill(db, session.bill_id);
    if (!isChairOfSenate(actor)) throw forbidden("Only the Chair of Senate can close a vote in Milestone 5.");
    if (session.status !== "Open") throw badRequest("Only an open vote can be closed.");
    const totals = calculateVoteTotals(db, session.id);
    const quorum = calculateQuorum(db, session.id);
    const finalResult = calculateFinalResult({ ...totals, quorumMet: quorum.quorumMet });
    const now = nowIso();
    run(
      db,
      "UPDATE vote_sessions SET status = ?, closed_by_user_id = ?, closed_at = ?, quorum_required = ?, quorum_met = ?, yes_count = ?, no_count = ?, abstain_count = ?, present_count = ?, final_result = ?, updated_at = ? WHERE id = ?",
      "Closed",
      actor.id,
      now,
      quorum.quorumRequired,
      quorum.quorumMet ? 1 : 0,
      totals.yesCount,
      totals.noCount,
      totals.abstainCount,
      totals.presentCount,
      finalResult,
      now,
      session.id,
    );
    run(db, "UPDATE bills SET status = ?, final_result = ?, updated_at = ? WHERE id = ?", "Vote Closed", finalResult, now, bill.id);
    addStatusEvent(db, { billId: bill.id, fromStatus: bill.status, toStatus: "Vote Closed", actorUserId: actor.id, reason: "Live vote closed.", notes: `Vote session ${session.id} closed and records locked.` });
    const finalStatus = finalResult === "Passed" ? "Passed" : finalResult === "Failed" ? "Failed" : "Other Final Result";
    run(db, "UPDATE bills SET status = ?, updated_at = ? WHERE id = ?", finalStatus, now, bill.id);
    addStatusEvent(db, { billId: bill.id, fromStatus: "Vote Closed", toStatus: finalStatus, actorUserId: "system", reason: "Final vote result calculated for Milestone 5.", notes: `Final result: ${finalResult}. Public archive publication remains Milestone 6.` });
    run(db, "UPDATE agenda_items SET status = ?, updated_at = ? WHERE id = ?", "Closed", now, session.agenda_item_id);
    addAuditLog(db, { actorUserId: actor.id, actionType: "vote.closed", entityType: "VoteSession", entityId: session.id, oldValue: "Open", newValue: "Closed", reason: "Vote closed and totals calculated.", metadata: { billId: bill.id, totals, finalResult } });
    return getVoteSessionContext(db, session.id);
  });
}

export function castVote(db, actor, voteSessionId, choice) {
  return transaction(db, () => {
    const session = requireVoteSession(db, voteSessionId);
    const blockedReason = getVotingBlockedReason(db, actor, session);
    if (blockedReason) throw forbidden(blockedReason);
    if (!VOTE_CHOICES.includes(choice)) throw badRequest("Vote choice must be Yes, No, Abstain, or Present.");
    const senator = getSenatorByUserId(db, actor.id);
    const existing = get(db, "SELECT * FROM vote_records WHERE vote_session_id = ? AND senator_profile_id = ? AND is_current = 1", session.id, senator.id);
    const now = nowIso();
    if (existing) {
      run(db, "UPDATE vote_records SET choice = ?, updated_at = ? WHERE id = ?", choice, now, existing.id);
      run(db, "UPDATE vote_sessions SET updated_at = ? WHERE id = ?", now, session.id);
      return get(db, "SELECT * FROM vote_records WHERE id = ?", existing.id);
    }
    const id = `vote-record-${session.id}-${senator.id}-${Date.now()}`;
    run(db, "INSERT INTO vote_records VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", id, session.id, senator.id, choice, 1, now, now, null, null);
    run(db, "UPDATE vote_sessions SET updated_at = ? WHERE id = ?", now, session.id);
    return get(db, "SELECT * FROM vote_records WHERE id = ?", id);
  });
}

export function correctClosedVoteRecord(db, actor, voteRecordId, input) {
  return transaction(db, () => {
    if (!isAdmin(actor)) throw forbidden("Only Admin can correct closed vote records.");
    if (!trim(input.reason)) throw badRequest("Correction reason is required.");
    if (!VOTE_CHOICES.includes(input.choice)) throw badRequest("Vote choice must be Yes, No, Abstain, or Present.");
    const record = get(db, "SELECT * FROM vote_records WHERE id = ? AND is_current = 1", voteRecordId);
    if (!record) throw notFound("Vote record not found.");
    const session = requireVoteSession(db, record.vote_session_id);
    if (session.status !== "Closed") throw badRequest("Only closed vote records can be corrected through the admin correction flow.");
    const now = nowIso();
    run(db, "UPDATE vote_records SET choice = ?, corrected_by_user_id = ?, correction_reason = ?, updated_at = ? WHERE id = ?", input.choice, actor.id, trim(input.reason), now, record.id);
    addAuditLog(db, { actorUserId: actor.id, actionType: "vote_record.corrected", entityType: "VoteRecord", entityId: record.id, oldValue: record.choice, newValue: input.choice, reason: trim(input.reason), metadata: { voteSessionId: session.id, senatorProfileId: record.senator_profile_id } });
    return get(db, "SELECT * FROM vote_records WHERE id = ?", record.id);
  });
}

export function getPublicOpenVotePayload(db, voteSessionId) {
  const session = requireVoteSession(db, voteSessionId);
  if (session.status !== "Open") return null;
  const bill = requireBill(db, session.bill_id);
  const quorum = calculateQuorum(db, session.id);
  return {
    voteSessionId: session.id,
    status: session.status,
    motionText: session.motion_text,
    motionType: session.motion_type,
    billId: bill.bill_number,
    billTitle: bill.title,
    quorumRequired: quorum.quorumRequired,
    participatingCount: quorum.participatingCount,
    submittedCount: getSubmittedVoteCount(db, session.id),
    timerSeconds: session.timer_seconds,
    openedAt: session.opened_at,
  };
}

export function getPublicClosedVotePayload(db, voteSessionId) {
  const session = requireVoteSession(db, voteSessionId);
  if (session.status !== "Closed") return null;
  const bill = requireBill(db, session.bill_id);
  const quorum = calculateQuorum(db, session.id);
  const totals = calculateVoteTotals(db, session.id);
  return {
    voteSessionId: session.id,
    status: session.status,
    motionText: session.motion_text,
    motionType: session.motion_type,
    billId: bill.bill_number,
    billTitle: bill.title,
    quorumRequired: quorum.quorumRequired,
    participatingCount: quorum.participatingCount,
    quorumMet: Boolean(session.quorum_met ?? quorum.quorumMet),
    timerSeconds: session.timer_seconds,
    closedAt: session.closed_at,
    finalResult: session.final_result,
    ...totals,
    rollCall: all(
      db,
      `SELECT vr.senator_profile_id AS senatorProfileId, sp.first_name || ' ' || sp.last_name AS displayName,
        sp.constituency, c.name AS committee, vr.choice, vr.submitted_at AS submittedAt
       FROM vote_records vr
       JOIN senator_profiles sp ON sp.id = vr.senator_profile_id
       LEFT JOIN committee_memberships cm ON cm.senator_profile_id = sp.id
       LEFT JOIN committees c ON c.id = cm.committee_id
       WHERE vr.vote_session_id = ? AND vr.is_current = 1
       ORDER BY displayName`,
      session.id,
    ),
  };
}

export function getVoteSessionContext(db, voteSessionId) {
  const session = requireVoteSession(db, voteSessionId);
  return {
    voteSession: session,
    bill: get(db, "SELECT * FROM bills WHERE id = ?", session.bill_id),
    revision: get(db, "SELECT * FROM bill_revisions WHERE id = ?", session.bill_revision_id),
    report: get(db, "SELECT * FROM committee_reports WHERE id = ?", session.committee_report_id),
    meeting: get(db, "SELECT * FROM meetings WHERE id = ?", session.meeting_id),
    records: all(db, "SELECT * FROM vote_records WHERE vote_session_id = ? ORDER BY submitted_at", session.id),
    quorum: calculateQuorum(db, session.id),
    submittedCount: getSubmittedVoteCount(db, session.id),
  };
}

function getVotingBlockedReason(db, actor, session) {
  if (session.status === "Pending") return "This vote has not opened yet.";
  if (session.status === "Closed") return "This vote is closed.";
  if (session.status !== "Open") return "No open vote session is selected.";
  if (!actor) return "No senator profile found for this user.";
  if (isPublicViewer(actor)) return "Public viewers cannot vote.";
  const senator = getSenatorByUserId(db, actor.id);
  if (!senator) return "No senator profile found for this user.";
  if (senator.active_status !== "active" || !senator.voting_eligible) return "Inactive senators are not eligible to vote.";
  const bill = get(db, "SELECT * FROM bills WHERE id = ?", session.bill_id);
  if (bill?.status !== "Live Vote Open") return "No open vote session is selected.";
  return null;
}

function calculateQuorum(db, voteSessionId) {
  const session = requireVoteSession(db, voteSessionId);
  const eligibleCount = get(db, "SELECT COUNT(*) AS count FROM senator_profiles WHERE active_status = 'active' AND voting_eligible = 1").count;
  const quorumRequired = session.quorum_required || calculateQuorumRequired(eligibleCount);
  const participatingCount = getSubmittedVoteCount(db, voteSessionId);
  return { quorumRequired, participatingCount, quorumMet: participatingCount >= quorumRequired };
}

function calculateVoteTotals(db, voteSessionId) {
  const rows = all(db, "SELECT choice, COUNT(*) AS count FROM vote_records WHERE vote_session_id = ? AND is_current = 1 GROUP BY choice", voteSessionId);
  const totals = { yesCount: 0, noCount: 0, abstainCount: 0, presentCount: 0 };
  for (const row of rows) {
    if (row.choice === "Yes") totals.yesCount = row.count;
    if (row.choice === "No") totals.noCount = row.count;
    if (row.choice === "Abstain") totals.abstainCount = row.count;
    if (row.choice === "Present") totals.presentCount = row.count;
  }
  return totals;
}

function calculateFinalResult({ yesCount, noCount, quorumMet }) {
  if (!quorumMet) return "Failed";
  return yesCount > noCount ? "Passed" : "Failed";
}

function getSubmittedVoteCount(db, voteSessionId) {
  return get(db, "SELECT COUNT(*) AS count FROM vote_records WHERE vote_session_id = ? AND is_current = 1", voteSessionId).count;
}

function requireVoteSession(db, voteSessionId) {
  const session = get(db, "SELECT * FROM vote_sessions WHERE id = ?", voteSessionId);
  if (!session) throw notFound("Vote session not found.");
  return session;
}

function trim(value) {
  return typeof value === "string" ? value.trim() : "";
}

function nowIso() {
  return new Date().toISOString();
}
