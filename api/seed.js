import { agendaItems } from "../lib/mock/agenda-items.js";
import { auditLogs } from "../lib/mock/audit-logs.js";
import { billRevisions } from "../lib/mock/bill-revisions.js";
import { billStatusEvents } from "../lib/mock/bill-status-events.js";
import { bills } from "../lib/mock/bills.js";
import { committeeMemberships } from "../lib/mock/committee-memberships.js";
import { committeeReports } from "../lib/mock/committee-reports.js";
import { committees } from "../lib/mock/committees.js";
import { meetings } from "../lib/mock/meetings.js";
import { publicBillRecords } from "../lib/mock/public-bill-records.js";
import { senators } from "../lib/mock/senators.js";
import { users } from "../lib/mock/users.js";
import { voteRecords } from "../lib/mock/vote-records.js";
import { voteSessions } from "../lib/mock/vote-sessions.js";
import { get, run, serialize, transaction } from "./db.js";

export function seedDatabase(db) {
  const existing = get(db, "SELECT COUNT(*) AS count FROM users");
  if (existing.count > 0) return;

  transaction(db, () => {
    for (const user of users) {
      run(db, "INSERT INTO users VALUES (?, ?, ?, ?, ?, ?, ?)", user.id, user.email, user.displayName, user.role, user.isActive ? 1 : 0, user.createdAt, user.updatedAt);
    }
    for (const senator of senators) {
      run(db, "INSERT INTO senator_profiles VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", senator.id, senator.userId, senator.firstName, senator.lastName, senator.uarkEmail, senator.constituency, senator.senateRole, senator.term, senator.activeStatus, senator.votingEligible ? 1 : 0, senator.profileConfirmedAt, senator.createdAt, senator.updatedAt);
    }
    for (const committee of committees) {
      run(db, "INSERT INTO committees VALUES (?, ?, ?, ?, ?, ?, ?, ?)", committee.id, committee.name, committee.description, committee.chairSenatorProfileId, committee.isActive ? 1 : 0, committee.meetingTime, committee.createdAt, committee.updatedAt);
    }
    for (const membership of committeeMemberships) {
      run(db, "INSERT INTO committee_memberships VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", membership.id, membership.senatorProfileId, membership.committeeId, membership.committeeRole, membership.confirmationStatus, membership.confirmedAt, membership.correctedByUserId ?? null, membership.correctionReason ?? null, membership.createdAt, membership.updatedAt);
    }
    for (const meeting of meetings) {
      run(db, "INSERT INTO meetings VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", meeting.id, meeting.title, meeting.meetingDate, meeting.startTime, meeting.location, meeting.status, meeting.agendaPublishedAt, meeting.quorumRequired, meeting.senatorsPresentCount, meeting.createdAt, meeting.updatedAt);
    }
    for (const bill of bills) {
      run(db, "INSERT INTO bills VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", bill.id, bill.billNumber, bill.session, bill.title, bill.billType, bill.sponsorSenatorProfileId, bill.assignedCommitteeId, bill.status, bill.currentRevisionId, bill.firstReadingMeetingId, bill.secondReadingMeetingId, bill.committeeReportId, bill.finalResult, bill.publicRecordPublishedAt ?? null, bill.createdAt, bill.updatedAt);
    }
    for (const revision of billRevisions) {
      run(db, "INSERT INTO bill_revisions VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", revision.id, revision.billId, revision.revisionNumber, revision.documentUrl, revision.plainEnglishSummary, revision.changeSummary, revision.notesToReviewers, revision.createdByUserId, revision.acceptedForFirstReadingAt, revision.createdAt);
    }
    for (const event of billStatusEvents) {
      run(db, "INSERT INTO bill_status_events VALUES (?, ?, ?, ?, ?, ?, ?, ?)", event.id, event.billId, event.fromStatus, event.toStatus, event.actorUserId, event.reason, event.notes, event.createdAt);
    }
    for (const report of committeeReports) {
      run(db, "INSERT INTO committee_reports VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", report.id, report.billId, report.committeeId, report.meetingId ?? null, report.reportTitle, report.recommendation, report.committeeYesCount || 0, report.committeeNoCount || 0, report.committeeAbstainCount || 0, report.reportText, report.amendmentsSummary, report.status, report.submittedByUserId, report.submittedAt, report.deliveredBeforeSecondReadingAt, report.createdAt, report.updatedAt);
    }
    for (const item of agendaItems) {
      run(db, "INSERT INTO agenda_items VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", item.id, item.meetingId, item.billId, item.section, item.motionText, item.orderIndex, item.status, item.notes, item.createdAt, item.updatedAt);
    }
    if (!get(db, "SELECT id FROM agenda_items WHERE id = ?", "agenda-parking-safety-second-reading")) {
      run(db, "INSERT INTO agenda_items VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", "agenda-parking-safety-second-reading", "meeting-2026-05-21", "bill-parking-safety", "Second Readings / Scheduled Votes", "Motion to pass the Parking Safety Lighting Bill.", 1, "Closed", "Closed vote seeded from mock vote session history.", "2026-05-21T18:30:00.000Z", "2026-05-21T18:47:00.000Z");
    }
    for (const session of voteSessions) {
      run(db, "INSERT INTO vote_sessions VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", session.id, session.meetingId, session.agendaItemId, session.billId, session.billRevisionId, session.committeeReportId, session.motionText, session.motionType, session.status, session.openedByUserId, session.closedByUserId, session.openedAt, session.closedAt, session.timerSeconds, session.quorumRequired, session.quorumMet === null ? null : session.quorumMet ? 1 : 0, session.yesCount, session.noCount, session.abstainCount, session.presentCount, session.finalResult, session.publishedAt, session.createdAt, session.updatedAt);
    }
    for (const record of voteRecords) {
      run(db, "INSERT INTO vote_records VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", record.id, record.voteSessionId, record.senatorProfileId, record.choice, record.isCurrent ? 1 : 0, record.submittedAt, record.updatedAt, record.correctedByUserId, record.correctionReason);
    }
    for (const record of publicBillRecords) {
      run(db, "INSERT INTO public_bill_records VALUES (?, ?, ?, ?, ?, ?, ?, ?)", record.id, record.billId, record.publicStatus, record.summary, record.finalResult, record.voteSessionId, record.publishedAt, record.publishedByUserId, record.lastCorrectedAt);
    }
    for (const entry of auditLogs) {
      run(db, "INSERT INTO audit_logs VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", entry.id, entry.actorUserId, entry.actionType, entry.entityType, entry.entityId, entry.oldValue, entry.newValue, entry.reason, entry.createdAt, serialize(entry.metadata));
    }
  });
}
