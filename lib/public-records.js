import { auditLogs } from "./mock/audit-logs.js";
import { billStatusEvents } from "./mock/bill-status-events.js";
import { findBillById, bills } from "./mock/bills.js";
import { findCommitteeById } from "./mock/committees.js";
import { findCommitteeReportById } from "./mock/committee-reports.js";
import { publicBillRecords, findPublicBillRecordByBillId, findPublicBillRecordById } from "./mock/public-bill-records.js";
import { findSenatorById } from "./mock/senators.js";
import { findVoteSessionById } from "./mock/vote-sessions.js";
import { getPublicClosedVotePayload } from "./voting.js";
import { isAdmin, isChairOfSenate } from "./permissions.js";

const FINAL_STATUSES = ["Passed", "Failed", "Other Final Result"];

export function createPublicBillRecord({ bill, voteSession, user, summary } = {}) {
  if (!bill) return failure("Bill not found.");
  if (!voteSession) return failure("Closed vote session is required.");
  if (!user) return failure("Publishing user is required.");
  if (!canPublishPublicRecord(user, bill, voteSession)) {
    return failure("Only closed final results may be published to the public archive.");
  }

  const existing = findPublicBillRecordByBillId(bill.id);
  if (existing) return success({ publicBillRecord: existing, bill, alreadyPublished: true });

  const now = new Date().toISOString();
  const record = {
    id: `public-record-${bill.id}-${Date.now()}`,
    billId: bill.id,
    publicStatus: "Published",
    summary: summary?.trim() || getPublicSafeBillData(bill.id)?.summary || "No public summary provided.",
    finalResult: bill.finalResult || voteSession.finalResult,
    voteSessionId: voteSession.id,
    publishedAt: now,
    publishedByUserId: user.id,
    lastCorrectedAt: null,
  };

  publicBillRecords.push(record);
  const fromStatus = bill.status;
  bill.status = "Public Record Published";
  bill.publicRecordPublishedAt = now;
  bill.updatedAt = now;
  voteSession.publishedAt = now;
  voteSession.updatedAt = now;

  billStatusEvents.push({
    id: `event-${bill.id}-public-record-published-${Date.now()}-${billStatusEvents.length}`,
    billId: bill.id,
    fromStatus,
    toStatus: "Public Record Published",
    actorUserId: user.id,
    reason: "Final public bill record published.",
    notes: `Public record ${record.id} created for closed vote session ${voteSession.id}.`,
    createdAt: now,
  });

  auditLogs.push({
    id: `audit-${bill.id}-public-record-published-${Date.now()}-${auditLogs.length}`,
    actorUserId: user.id,
    actionType: "public_record.published",
    entityType: "PublicBillRecord",
    entityId: record.id,
    oldValue: fromStatus,
    newValue: "Public Record Published",
    reason: "Public archive publication placeholder.",
    createdAt: now,
    metadata: { billId: bill.id, voteSessionId: voteSession.id, placeholder: true },
  });

  return success({ publicBillRecord: record, bill });
}

export function publishClosedVoteResult({ user, billId, voteSessionId, summary } = {}) {
  const bill = findBillById(billId);
  const voteSession = findVoteSessionById(voteSessionId);
  return createPublicBillRecord({ bill, voteSession, user, summary });
}

export function getPublicBillRecords() {
  return publicBillRecords.map(projectPublicRecord).filter(Boolean);
}

export function getPublicBillRecordByBillId(billId) {
  const record = findPublicBillRecordByBillId(billId);
  return projectPublicRecord(record);
}

export function getPublicBillRecordById(recordId) {
  return projectPublicRecord(findPublicBillRecordById(recordId));
}

export function searchPublicBillRecords(query) {
  const normalized = String(query || "").trim().toLowerCase();
  if (!normalized) return getPublicBillRecords();
  return getPublicBillRecords().filter((record) =>
    [record.billNumber, record.title, record.session, record.sponsor, record.committee, record.summary, record.finalResult]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(normalized)),
  );
}

export function filterPublicBillRecords({ status, result, committeeId, session } = {}) {
  return getPublicBillRecords().filter((record) => {
    if (status && status !== "All" && record.publicStatus !== status) return false;
    if (result && result !== "All" && record.finalResult !== result) return false;
    if (committeeId && committeeId !== "All" && record.committeeId !== committeeId) return false;
    if (session && session !== "All" && record.session !== session) return false;
    return true;
  });
}

export function canPublishPublicRecord(user, bill, voteSession) {
  if (!user || (!isChairOfSenate(user) && !isAdmin(user))) return false;
  if (!bill || !voteSession) return false;
  if (bill.status === "Rejected for Revision") return false;
  if (!FINAL_STATUSES.includes(bill.status)) return false;
  if (!FINAL_STATUSES.includes(bill.finalResult || voteSession.finalResult)) return false;
  return voteSession.billId === bill.id && voteSession.status === "Closed";
}

export function getPublicSafeBillData(billId) {
  const bill = findBillById(billId);
  if (!bill || bill.status === "Rejected for Revision") return null;
  const sponsor = findSenatorById(bill.sponsorSenatorProfileId);
  const committee = findCommitteeById(bill.assignedCommitteeId);
  const report = bill.committeeReportId ? findCommitteeReportById(bill.committeeReportId) : null;
  return {
    billId: bill.id,
    billNumber: bill.billNumber,
    session: bill.session,
    title: bill.title,
    billType: bill.billType,
    sponsor: sponsor ? `${sponsor.firstName} ${sponsor.lastName}` : "Unknown",
    committeeId: committee?.id || null,
    committee: committee?.name || "No committee",
    publicStatus: bill.status === "Public Record Published" ? "Published" : "Not Published",
    finalResult: bill.finalResult,
    summary: publicSummaryForBill(bill),
    committeeReportRecommendation: report?.recommendation || null,
    committeeReportSummary: report?.reportText || null,
  };
}

export function getPublicSafeRollCall(voteSessionId) {
  const payload = getPublicClosedVotePayload(voteSessionId);
  return payload?.rollCall || [];
}

function projectPublicRecord(record) {
  if (!record) return null;
  const bill = findBillById(record.billId);
  if (!bill || bill.status !== "Public Record Published") return null;
  const safeBill = getPublicSafeBillData(record.billId);
  const closedVote = getPublicClosedVotePayload(record.voteSessionId);
  if (!safeBill || !closedVote) return null;
  return {
    ...record,
    ...safeBill,
    meetingReference: closedVote.voteSessionId,
    voteTotals: {
      yesCount: closedVote.yesCount,
      noCount: closedVote.noCount,
      abstainCount: closedVote.abstainCount,
      presentCount: closedVote.presentCount,
      quorumMet: closedVote.quorumMet,
      quorumRequired: closedVote.quorumRequired,
    },
    rollCall: getPublicSafeRollCall(record.voteSessionId),
    closedAt: closedVote.closedAt,
  };
}

function publicSummaryForBill(bill) {
  return (
    {
      "bill-parking-safety": "Requests lighting and safety improvements in student parking areas.",
      "bill-test-vote": "Validates live-vote eligibility behavior in the mock portal.",
      "bill-meal-plan": "Requests expanded meal-plan flexibility and clearer dining communication.",
    }[bill.id] || `${bill.billNumber} final public legislative record.`
  );
}

function success(data) {
  return { ok: true, ...data };
}

function failure(error) {
  return { ok: false, error };
}
