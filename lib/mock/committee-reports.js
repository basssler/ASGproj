export const COMMITTEE_REPORT_STATUSES = ["draft", "submitted", "revised"];
export const COMMITTEE_RECOMMENDATIONS = ["Pass", "Pass with Amendments", "Do Not Pass", "Hold"];

export const committeeReports = [
  {
    id: "report-parking-safety-1",
    billId: "bill-parking-safety",
    committeeId: "committee-student-affairs",
    reportTitle: "Student Affairs Committee Report On Parking Safety Lighting",
    recommendation: "Pass with Amendments",
    reportText:
      "The Student Affairs Committee recommends advancing the bill with an amendment requesting coordination with Facilities Management.",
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
    committeeId: "committee-student-affairs",
    reportTitle: "Student Affairs Committee Report On Meal Plan Flexibility",
    recommendation: "Pass",
    reportText:
      "The Student Affairs Committee recommends that the Senate consider the bill at Second Reading after reviewing student dining concerns.",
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
    committeeId: "committee-academic-affairs",
    reportTitle: "Academic Affairs Committee Report On Test Vote Eligibility",
    recommendation: "Pass",
    reportText:
      "The Academic Affairs Committee recommends using this mock bill to validate independent senator voting eligibility.",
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
  return committeeReports.find((report) => report.billId === billId) || null;
}

export function findCommitteeReportsByCommitteeId(committeeId) {
  return committeeReports.filter((report) => report.committeeId === committeeId);
}
