import { agendaItems } from "./mock/agenda-items.js";
import { findStatusEventsByBillId } from "./mock/bill-status-events.js";
import { bills, findBillById } from "./mock/bills.js";
import { findCommitteeById } from "./mock/committees.js";
import { findCommitteeReportById } from "./mock/committee-reports.js";
import { publicBillRecords } from "./mock/public-bill-records.js";
import { findVoteRecordsBySessionId } from "./mock/vote-records.js";
import { voteSessions } from "./mock/vote-sessions.js";
import { calculateVoteTotals } from "./voting.js";

export function getWorkflowExceptions() {
  return [
    ...getBillWorkflowExceptions(),
    ...getVoteSessionExceptions(),
    ...getPublicRecordExceptions(),
  ];
}

export function getBillWorkflowExceptions() {
  const exceptions = [];
  for (const bill of bills) {
    if (bill.status === "Accepted for First Reading" && bill.firstReadingMeetingId) {
      exceptions.push(exception("bill.accepted_with_first_reading_meeting", "Bill accepted for First Reading already has a First Reading meeting but has not moved to scheduled.", "Bill", bill.id));
    }
    if (bill.status === "Scheduled for First Reading" && !bill.firstReadingMeetingId) {
      exceptions.push(exception("bill.scheduled_first_reading_missing_meeting", "Bill is scheduled for First Reading but has no First Reading meeting.", "Bill", bill.id));
    }
    if (bill.status === "First Reading Completed" && !findStatusEventsByBillId(bill.id).some((event) => event.toStatus === "First Reading Completed")) {
      exceptions.push(exception("bill.first_reading_completed_missing_event", "Bill is marked First Reading Completed but no matching status event exists.", "Bill", bill.id));
    }
    if (["Referred to Committee", "Committee Report Pending", "Committee Report Submitted"].includes(bill.status) && !findCommitteeById(bill.assignedCommitteeId)) {
      exceptions.push(exception("bill.referred_missing_committee", "Bill is referred to committee workflow but no assigned committee exists.", "Bill", bill.id));
    }
    if (bill.status === "Committee Report Submitted" && (!bill.committeeReportId || !findCommitteeReportById(bill.committeeReportId))) {
      exceptions.push(exception("bill.report_submitted_missing_report", "Bill is Committee Report Submitted but no committee report object exists.", "Bill", bill.id));
    }
    if (bill.status === "Scheduled for Second Reading / Vote") {
      if (!bill.committeeReportId || !findCommitteeReportById(bill.committeeReportId)) {
        exceptions.push(exception("bill.second_reading_missing_report", "Bill is scheduled for Second Reading / Vote but has no committee report.", "Bill", bill.id));
      }
      const sessions = voteSessions.filter((session) => session.billId === bill.id);
      if (!sessions.some((session) => session.motionText?.trim())) {
        exceptions.push(exception("bill.second_reading_missing_motion", "Bill is scheduled for Second Reading / Vote but has no motion text.", "Bill", bill.id));
      }
    }
    if (bill.status === "Public Record Published" && !publicBillRecords.some((record) => record.billId === bill.id)) {
      exceptions.push(exception("bill.published_missing_public_record", "Bill is Public Record Published but no PublicBillRecord exists.", "Bill", bill.id));
    }
  }
  return exceptions;
}

export function getVoteSessionExceptions() {
  const exceptions = [];
  for (const session of voteSessions) {
    const bill = findBillById(session.billId);
    const agendaItem = agendaItems.find((item) => item.id === session.agendaItemId);
    if (session.status === "Open" && !agendaItem) {
      exceptions.push(exception("vote.open_missing_agenda_item", "Open VoteSession has no matching agenda item.", "VoteSession", session.id));
    }
    if (session.status === "Closed" && !session.finalResult) {
      exceptions.push(exception("vote.closed_missing_final_result", "Closed VoteSession has no final result.", "VoteSession", session.id));
    }
    if (session.status === "Closed") {
      const totals = calculateVoteTotals(session.id);
      if (
        totals.yesCount !== session.yesCount ||
        totals.noCount !== session.noCount ||
        totals.abstainCount !== session.abstainCount ||
        totals.presentCount !== session.presentCount
      ) {
        exceptions.push(exception("vote.totals_mismatch", "VoteSession stored totals do not match current vote records.", "VoteSession", session.id));
      }
    }
    if (session.status !== "Pending" && !bill) {
      exceptions.push(exception("vote.missing_bill", "VoteSession references a missing bill.", "VoteSession", session.id));
    }
  }
  return exceptions;
}

export function getPublicRecordExceptions() {
  const exceptions = [];
  for (const record of publicBillRecords) {
    const session = voteSessions.find((item) => item.id === record.voteSessionId);
    if (!session || session.status !== "Closed") {
      exceptions.push(exception("public_record.non_closed_vote", "PublicBillRecord references a vote that is not closed.", "PublicBillRecord", record.id));
    }
    if (!findBillById(record.billId)) {
      exceptions.push(exception("public_record.missing_bill", "PublicBillRecord references a missing bill.", "PublicBillRecord", record.id));
    }
  }
  return exceptions;
}

function exception(code, message, entityType, entityId) {
  return {
    id: `${code}-${entityId}`,
    code,
    severity: "warning",
    message,
    entityType,
    entityId,
    correctionPath: "Review in Admin Dashboard and create an audited correction placeholder before changing records.",
  };
}
