export const COMMITTEE_REPORT_STATUSES = ["draft", "submitted", "attached", "revised"];

export const committeeReports = [
  {
    id: "report-student-fee-1",
    billId: "bill-student-fee",
    committeeId: "committee-finance",
    reportTitle: "Finance Committee Report On Student Fee Transparency",
    recommendation: "Do Pass",
    reportText:
      "The Finance Committee recommends that the Senate advance this bill to First Reading with the current fiscal transparency language.",
    amendmentsSummary: "No amendments recommended at this stage.",
    status: "attached",
    submittedByUserId: "user-luis",
    submittedAt: "2026-05-24T13:00:00.000Z",
    attachedToFirstReadingAt: "2026-05-24T13:10:00.000Z",
    createdAt: "2026-05-24T13:00:00.000Z",
    updatedAt: "2026-05-24T13:10:00.000Z",
  },
  {
    id: "report-food-security-1",
    billId: "bill-food-security",
    committeeId: "committee-student-affairs",
    reportTitle: "Student Affairs Committee Report On Campus Food Security",
    recommendation: "Do Pass",
    reportText:
      "The Student Affairs Committee recommends advancing the resolution after reviewing student access concerns and existing pantry support.",
    amendmentsSummary: "No amendments recommended before First Reading.",
    status: "attached",
    submittedByUserId: "user-senator-maya",
    submittedAt: "2026-05-24T15:45:00.000Z",
    attachedToFirstReadingAt: "2026-05-24T15:55:00.000Z",
    createdAt: "2026-05-24T15:45:00.000Z",
    updatedAt: "2026-05-24T15:55:00.000Z",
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
