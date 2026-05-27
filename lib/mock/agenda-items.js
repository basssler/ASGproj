export const AGENDA_SECTIONS = [
  "Call to Order",
  "Roll Call",
  "Approval of Minutes",
  "Special Orders",
  "Public Comment",
  "Old Business",
  "New Business",
  "First Readings",
  "Committee Reports",
  "Second Readings / Scheduled Votes",
  "Announcements",
  "Adjournment",
];

export const agendaItems = [
  item("agenda-call-order-0528", "meeting-2026-05-28", null, "Call to Order", "", 1, "Scheduled", "Chair calls the meeting to order."),
  item("agenda-roll-call-0528", "meeting-2026-05-28", null, "Roll Call", "", 1, "Scheduled", "Secretary records attendance."),
  item("agenda-minutes-0528", "meeting-2026-05-28", null, "Approval of Minutes", "Motion to approve the minutes from the previous Senate meeting.", 1, "Scheduled", ""),
  item("agenda-food-security-first-reading", "meeting-2026-05-28", "bill-food-security", "First Readings", "", 1, "Scheduled", "First Reading scheduled after Chair acceptance."),
  item("agenda-meal-plan-second-reading", "meeting-2026-05-28", "bill-meal-plan", "Second Readings / Scheduled Votes", "Motion to pass the Meal Plan Flexibility Act.", 1, "Scheduled", "Pending vote shell only; voting is not open."),
  item("agenda-test-vote-second-reading", "meeting-2026-05-28", "bill-test-vote", "Second Readings / Scheduled Votes", "Motion to pass the Test Vote Eligibility Bill.", 2, "Open", "Open vote used to validate independent senator eligibility."),
  item("agenda-announcements-0528", "meeting-2026-05-28", null, "Announcements", "", 1, "Scheduled", ""),
  item("agenda-adjournment-0528", "meeting-2026-05-28", null, "Adjournment", "Motion to adjourn.", 1, "Scheduled", ""),
  item("agenda-textbook-report-0521", "meeting-2026-05-21", "bill-textbook-costs", "Committee Reports", "", 1, "Completed", "Academic Affairs report pending after referral."),
];

export function findAgendaItemsByMeetingId(meetingId) {
  return agendaItems
    .filter((item) => item.meetingId === meetingId)
    .sort((a, b) => AGENDA_SECTIONS.indexOf(a.section) - AGENDA_SECTIONS.indexOf(b.section) || a.orderIndex - b.orderIndex);
}

export function findAgendaItemsByBillId(billId) {
  return agendaItems.filter((item) => item.billId === billId);
}

function item(id, meetingId, billId, section, motionText, orderIndex, status, notes) {
  return {
    id,
    meetingId,
    billId,
    section,
    motionText,
    orderIndex,
    status,
    notes,
    createdAt: "2026-05-25T14:00:00.000Z",
    updatedAt: "2026-05-25T14:00:00.000Z",
  };
}
