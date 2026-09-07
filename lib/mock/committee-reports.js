export const COMMITTEE_REPORT_STATUSES = ["draft", "held", "submitted", "revised"];
export const COMMITTEE_RECOMMENDATIONS = ["Pass", "Pass with Amendments", "Do Not Pass", "Hold"];

export const committeeReports = [
  {
    id: "report-parking-safety-1",
    billId: "bill-parking-safety",
    committeeId: "committee-infrastructure",
    meetingId: "meeting-2026-05-21",
    reportTitle: "Infrastructure Committee Report On Parking Safety Lighting",
    recommendation: "Pass with Amendments",
    committeeYesCount: 4,
    committeeNoCount: 1,
    committeeAbstainCount: 0,
    reportText:
      "The Infrastructure Committee recommends advancing the bill with an amendment requesting coordination with Facilities Management.",
    rationale: "The requested lighting assessment addresses a documented campus-safety concern within the committee's jurisdiction.",
    recommendationWasUnanimous: false,
    majorityReport: "A majority recommends passage with the reporting amendment.",
    minorityReport: "A minority preferred a narrower implementation timeline.",
    amendmentsSummary: "Add reporting language for priority lighting areas.",
    status: "submitted",
    submittedByUserId: "user-senator-maya",
    submittedAt: "2026-05-25T11:00:00.000Z",
    deliveredBeforeSecondReadingAt: "2026-05-25T11:00:00.000Z",
    createdAt: "2026-05-25T10:30:00.000Z",
    updatedAt: "2026-05-25T11:00:00.000Z",
  },
  {
    id: "report-meal-plan-1",
    billId: "bill-meal-plan",
    committeeId: "committee-campus-life",
    meetingId: "meeting-2026-05-21",
    reportTitle: "Campus Life Committee Report On Meal Plan Flexibility",
    recommendation: "Pass",
    committeeYesCount: 5,
    committeeNoCount: 0,
    committeeAbstainCount: 0,
    reportText:
      "The Campus Life Committee recommends that the Senate consider the bill at Second Reading after reviewing student dining concerns.",
    rationale: "The proposal addresses student access and flexibility within the committee's campus-life jurisdiction.",
    recommendationWasUnanimous: true,
    majorityReport: "The committee unanimously recommends passage.",
    minorityReport: "",
    amendmentsSummary: "No amendments recommended.",
    status: "submitted",
    submittedByUserId: "user-senator-maya",
    submittedAt: "2026-05-25T13:00:00.000Z",
    deliveredBeforeSecondReadingAt: "2026-05-25T13:00:00.000Z",
    createdAt: "2026-05-25T12:45:00.000Z",
    updatedAt: "2026-05-25T13:00:00.000Z",
  },
  {
    id: "report-test-vote-1",
    billId: "bill-test-vote",
    committeeId: "committee-academics",
    meetingId: "meeting-2026-05-21",
    reportTitle: "Academics Committee Report On Test Vote Eligibility",
    recommendation: "Pass",
    committeeYesCount: 3,
    committeeNoCount: 0,
    committeeAbstainCount: 1,
    reportText:
      "The Academics Committee recommends using this mock bill to validate independent senator voting eligibility.",
    rationale: "The test record provides a complete demonstration of the final-consideration workflow.",
    recommendationWasUnanimous: false,
    majorityReport: "A majority recommends passage for demonstration purposes.",
    minorityReport: "One member abstained and supplied no separate position.",
    amendmentsSummary: "No amendments recommended.",
    status: "submitted",
    submittedByUserId: "user-chair-amara",
    submittedAt: "2026-05-27T17:30:00.000Z",
    deliveredBeforeSecondReadingAt: "2026-05-27T17:30:00.000Z",
    createdAt: "2026-05-27T17:15:00.000Z",
    updatedAt: "2026-05-27T17:30:00.000Z",
  },
];

export function findCommitteeReportById(reportId) {
  return committeeReports.find((report) => report.id === reportId) || null;
}

export function findCommitteeReportByBillId(billId) {
  return committeeReports.filter((report) => report.billId === billId).at(-1) || null;
}

export function findCommitteeReportsByCommitteeId(committeeId) {
  return committeeReports.filter((report) => report.committeeId === committeeId);
}
