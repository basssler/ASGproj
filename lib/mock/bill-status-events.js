export const billStatusEvents = [
  event("event-campus-transit-draft", "bill-campus-transit", null, "Draft Submitted", "user-senator-maya", "Bill draft submitted.", "Initial draft created by sponsor.", "2026-05-21T15:00:00.000Z"),
  event("event-campus-transit-filed", "bill-campus-transit", "Draft Submitted", "Filed by Pro Tempore", "user-jackson", "Pro Tempore received and filed the bill.", "Filed for Chair of Senate review.", "2026-05-21T15:08:00.000Z"),
  event("event-campus-transit-review", "bill-campus-transit", "Filed by Pro Tempore", "Under Chair Review", "system", "Filed bill routed to Chair of Senate review.", "The Chair of Senate decides whether to accept or reject for First Reading.", "2026-05-21T15:10:00.000Z"),
  event("event-library-hours-draft", "bill-library-hours", null, "Draft Submitted", "user-chair-amara", "Bill draft submitted.", "Initial draft created by sponsor.", "2026-05-22T16:00:00.000Z"),
  event("event-library-hours-filed", "bill-library-hours", "Draft Submitted", "Filed by Pro Tempore", "user-jackson", "Pro Tempore received and filed the bill.", "Filed for Chair review.", "2026-05-22T16:05:00.000Z"),
  event("event-library-hours-review", "bill-library-hours", "Filed by Pro Tempore", "Under Chair Review", "system", "Filed bill routed to Chair of Senate review.", "Awaiting Chair decision.", "2026-05-22T16:07:00.000Z"),
  event("event-library-hours-rejected", "bill-library-hours", "Under Chair Review", "Rejected for Revision", "user-luis", "Chair returned bill for revision.", "Please add fiscal impact details and clarify operational ownership.", "2026-05-22T16:20:00.000Z"),
  event("event-student-fee-draft", "bill-student-fee", null, "Draft Submitted", "user-jackson", "Bill draft submitted.", "Initial draft created by sponsor.", "2026-05-23T14:00:00.000Z"),
  event("event-student-fee-filed", "bill-student-fee", "Draft Submitted", "Filed by Pro Tempore", "user-jackson", "Pro Tempore received and filed the bill.", "Filed for Chair review.", "2026-05-23T14:02:00.000Z"),
  event("event-student-fee-review", "bill-student-fee", "Filed by Pro Tempore", "Under Chair Review", "system", "Filed bill routed to Chair of Senate review.", "Awaiting Chair decision.", "2026-05-23T14:03:00.000Z"),
  event("event-student-fee-accepted", "bill-student-fee", "Under Chair Review", "Accepted for First Reading", "user-luis", "Chair accepted bill for First Reading.", "Accepted draft revision for First Reading.", "2026-05-23T14:35:00.000Z"),
  event("event-food-security-draft", "bill-food-security", null, "Draft Submitted", "user-senator-maya", "Bill draft submitted.", "Initial draft created by sponsor.", "2026-05-24T15:00:00.000Z"),
  event("event-food-security-filed", "bill-food-security", "Draft Submitted", "Filed by Pro Tempore", "user-jackson", "Pro Tempore received and filed the bill.", "Filed for Chair review.", "2026-05-24T15:03:00.000Z"),
  event("event-food-security-review", "bill-food-security", "Filed by Pro Tempore", "Under Chair Review", "system", "Filed bill routed to Chair of Senate review.", "Awaiting Chair decision.", "2026-05-24T15:04:00.000Z"),
  event("event-food-security-accepted", "bill-food-security", "Under Chair Review", "Accepted for First Reading", "user-luis", "Chair accepted bill for First Reading.", "Accepted draft revision for First Reading.", "2026-05-24T15:35:00.000Z"),
  event("event-food-security-scheduled", "bill-food-security", "Accepted for First Reading", "Scheduled for First Reading", "user-luis", "Scheduled for First Reading.", "Placed on the September 8 agenda under New Business.", "2026-08-31T16:00:00.000Z"),
  event("event-textbook-draft", "bill-textbook-costs", null, "Draft Submitted", "user-chair-amara", "Bill draft submitted.", "Initial draft created by sponsor.", "2026-05-20T13:00:00.000Z"),
  event("event-textbook-filed", "bill-textbook-costs", "Draft Submitted", "Filed by Pro Tempore", "user-jackson", "Pro Tempore received and filed the bill.", "Filed for Chair review.", "2026-05-20T13:20:00.000Z"),
  event("event-textbook-review", "bill-textbook-costs", "Filed by Pro Tempore", "Under Chair Review", "system", "Filed bill routed to Chair of Senate review.", "Awaiting Chair decision.", "2026-05-20T13:25:00.000Z"),
  event("event-textbook-accepted", "bill-textbook-costs", "Under Chair Review", "Accepted for First Reading", "user-luis", "Chair accepted bill for First Reading.", "Accepted draft revision.", "2026-05-20T14:30:00.000Z"),
  event("event-textbook-scheduled", "bill-textbook-costs", "Accepted for First Reading", "Scheduled for First Reading", "user-luis", "Scheduled for First Reading.", "Placed on the May 21 agenda.", "2026-05-20T15:00:00.000Z"),
  event("event-textbook-first-reading", "bill-textbook-costs", "Scheduled for First Reading", "First Reading Completed", "user-luis", "First Reading completed.", "No committee report required for First Reading completion.", "2026-05-21T16:30:00.000Z"),
  event("event-textbook-referred", "bill-textbook-costs", "First Reading Completed", "Referred to Committee", "user-luis", "Chair referred bill to standing committee.", "Referred to Academics Committee.", "2026-05-21T16:45:00.000Z"),
  event("event-textbook-report-pending", "bill-textbook-costs", "Referred to Committee", "Committee Report Pending", "system", "Committee report is pending before Second Reading.", "Committee chair must submit a recommendation.", "2026-05-21T17:00:00.000Z"),
  event("event-parking-report-submitted", "bill-parking-safety", "Committee Report Pending", "Committee Report Submitted", "user-senator-maya", "Committee chair submitted committee report.", "Recommendation: Pass with Amendments.", "2026-05-25T11:00:00.000Z"),
  event("event-meal-plan-scheduled-vote", "bill-meal-plan", "Committee Report Submitted", "Scheduled for Second Reading / Vote", "user-luis", "Scheduled for Second Reading and vote.", "Pending vote shell vote-meal-plan-1 created. Voting is not open.", "2026-05-25T14:00:00.000Z"),
];

export function findStatusEventsByBillId(billId) {
  return billStatusEvents
    .filter((item) => item.billId === billId)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

function event(id, billId, fromStatus, toStatus, actorUserId, reason, notes, createdAt) {
  return { id, billId, fromStatus, toStatus, actorUserId, reason, notes, createdAt };
}
