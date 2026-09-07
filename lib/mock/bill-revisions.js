export const billRevisions = [
  {
    id: "revision-campus-transit-1",
    billId: "bill-campus-transit",
    revisionNumber: 1,
    documentUrl: "Draft document placeholder",
    plainEnglishSummary: "Requests a review of late-night campus transit options for students.",
    changeSummary: "Initial submission.",
    notesToReviewers: "Please review whether the proposed language should be framed as a resolution.",
    createdByUserId: "user-senator-maya",
    acceptedForFirstReadingAt: null,
    createdAt: "2026-05-21T15:00:00.000Z",
  },
  {
    id: "revision-library-hours-1",
    billId: "bill-library-hours",
    revisionNumber: 1,
    documentUrl: "Draft document placeholder",
    plainEnglishSummary: "Proposes expanded library hours during finals and high-demand academic periods.",
    changeSummary: "Initial submission.",
    notesToReviewers: "Sponsor requests clarity on implementation timeline.",
    createdByUserId: "user-chair-amara",
    acceptedForFirstReadingAt: null,
    createdAt: "2026-05-22T16:00:00.000Z",
  },
  {
    id: "revision-student-fee-1",
    billId: "bill-student-fee",
    revisionNumber: 1,
    documentUrl: "Draft document placeholder",
    plainEnglishSummary: "Requires clearer student-facing publication of fee allocation categories.",
    changeSummary: "Initial submission.",
    notesToReviewers: "Appropriations Committee leadership reviewed the draft structure.",
    createdByUserId: "user-jackson",
    acceptedForFirstReadingAt: "2026-05-23T14:35:00.000Z",
    createdAt: "2026-05-23T14:00:00.000Z",
  },
  {
    id: "revision-food-security-1",
    billId: "bill-food-security",
    revisionNumber: 1,
    documentUrl: "Draft document placeholder",
    plainEnglishSummary: "Requests continued support for food security resources and pantry awareness on campus.",
    changeSummary: "Initial submission.",
    notesToReviewers: "Campus Life reviewed constituent feedback before submission.",
    createdByUserId: "user-senator-maya",
    acceptedForFirstReadingAt: "2026-05-24T15:35:00.000Z",
    createdAt: "2026-05-24T15:00:00.000Z",
  },
  {
    id: "revision-textbook-costs-1",
    billId: "bill-textbook-costs",
    revisionNumber: 1,
    documentUrl: "Draft document placeholder",
    plainEnglishSummary: "Encourages lower-cost course material practices and transparent syllabus cost notices.",
    changeSummary: "Initial submission.",
    notesToReviewers: "Prepared for Academics Committee referral after First Reading.",
    createdByUserId: "user-chair-amara",
    acceptedForFirstReadingAt: "2026-05-20T14:30:00.000Z",
    createdAt: "2026-05-20T13:00:00.000Z",
  },
  {
    id: "revision-parking-safety-1",
    billId: "bill-parking-safety",
    revisionNumber: 1,
    documentUrl: "Draft document placeholder",
    plainEnglishSummary: "Requests review of lighting and safety conditions in student parking areas.",
    changeSummary: "Initial submission.",
    notesToReviewers: "Sponsor requests Second Reading after committee report delivery.",
    createdByUserId: "user-luis",
    acceptedForFirstReadingAt: "2026-05-19T14:20:00.000Z",
    createdAt: "2026-05-19T12:00:00.000Z",
  },
  {
    id: "revision-meal-plan-1",
    billId: "bill-meal-plan",
    revisionNumber: 1,
    documentUrl: "Draft document placeholder",
    plainEnglishSummary: "Requests expanded meal-plan flexibility and clearer student communication.",
    changeSummary: "Initial submission.",
    notesToReviewers: "Committee report has been delivered for Second Reading scheduling.",
    createdByUserId: "user-senator-maya",
    acceptedForFirstReadingAt: "2026-05-18T13:30:00.000Z",
    createdAt: "2026-05-18T12:00:00.000Z",
  },
  {
    id: "revision-test-vote-1",
    billId: "bill-test-vote",
    revisionNumber: 1,
    documentUrl: "Draft document placeholder",
    plainEnglishSummary: "Validates that each active eligible senator can vote independently in an open session.",
    changeSummary: "Initial submission.",
    notesToReviewers: "Used for live-vote eligibility QA.",
    createdByUserId: "user-chair-amara",
    acceptedForFirstReadingAt: "2026-05-18T13:30:00.000Z",
    createdAt: "2026-05-18T12:00:00.000Z",
  },
];

export function findRevisionById(revisionId) {
  return billRevisions.find((revision) => revision.id === revisionId) || null;
}

export function findRevisionsByBillId(billId) {
  return billRevisions
    .filter((revision) => revision.billId === billId)
    .sort((a, b) => a.revisionNumber - b.revisionNumber);
}

export function getLatestRevisionForBill(billId) {
  return findRevisionsByBillId(billId).at(-1) || null;
}
