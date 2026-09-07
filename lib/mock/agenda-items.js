export const AGENDA_SECTIONS = [
  "Call to Order",
  "Pledge of Allegiance",
  "Moment of Silence",
  "Roll Call",
  "Approval of Minutes",
  "Officer Reports",
  "Special Reports and Presentations",
  "Announcements",
  "Nominations, Elections, and Appointments",
  "Public Comment",
  "Old Business",
  "New Business",
  "Adjournment",
];

export const agendaItems = [
  item("agenda-call-order-0908", "meeting-2026-09-08", null, "Call to Order", "", 1, "Scheduled", "Chair calls the meeting to order."),
  item("agenda-pledge-0908", "meeting-2026-09-08", null, "Pledge of Allegiance", "", 1, "Scheduled", ""),
  item("agenda-silence-0908", "meeting-2026-09-08", null, "Moment of Silence", "", 1, "Scheduled", ""),
  item("agenda-roll-call-0908", "meeting-2026-09-08", null, "Roll Call", "", 1, "Scheduled", "Legislative Clerk records attendance and verifies quorum."),
  item("agenda-minutes-0908", "meeting-2026-09-08", null, "Approval of Minutes", "Motion to approve the minutes from the previous Senate meeting.", 1, "Scheduled", ""),
  item("agenda-officer-report-0908", "meeting-2026-09-08", null, "Officer Reports", "", 1, "Scheduled", "Chair of Senate report."),
  item("agenda-meal-plan-second-reading", "meeting-2026-09-08", "bill-meal-plan", "Old Business", "Motion to pass the Meal Plan Flexibility Act.", 1, "Scheduled", "Committee report, amendments, authorship report, debate, and final vote.", "Second Reading / Vote"),
  item("agenda-test-vote-second-reading", "meeting-2026-09-08", "bill-test-vote", "Old Business", "Motion to pass the Test Vote Eligibility Bill.", 2, "Open", "Open vote used to validate independent senator eligibility.", "Second Reading / Vote"),
  item("agenda-food-security-first-reading", "meeting-2026-09-08", "bill-food-security", "New Business", "", 1, "Scheduled", "First Reading scheduled after Chair acceptance.", "First Reading"),
  item("agenda-announcements-0908", "meeting-2026-09-08", null, "Announcements", "", 1, "Scheduled", ""),
  item("agenda-adjournment-0908", "meeting-2026-09-08", null, "Adjournment", "Motion to adjourn.", 1, "Scheduled", ""),
  item("agenda-textbook-report-0901", "meeting-2026-09-01", "bill-textbook-costs", "Old Business", "", 1, "Completed", "Academics Committee report delivered before final consideration.", "Committee Report"),
];

export function findAgendaItemsByMeetingId(meetingId) {
  return agendaItems
    .filter((item) => item.meetingId === meetingId)
    .sort((a, b) => AGENDA_SECTIONS.indexOf(a.section) - AGENDA_SECTIONS.indexOf(b.section) || a.orderIndex - b.orderIndex);
}

export function findAgendaItemsByBillId(billId) {
  return agendaItems.filter((item) => item.billId === billId);
}

function item(id, meetingId, billId, section, motionText, orderIndex, status, notes, itemKind = null) {
  return {
    id,
    meetingId,
    billId,
    section,
    motionText,
    orderIndex,
    status,
    notes,
    itemKind,
    createdAt: "2026-08-31T14:00:00.000Z",
    updatedAt: "2026-08-31T14:00:00.000Z",
  };
}
