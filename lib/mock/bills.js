export const BILL_STATUSES = [
  "Draft Submitted",
  "Under Chair/Pro Tempore Review",
  "Rejected for Revision",
  "Resubmitted",
  "Accepted for First Reading",
  "First Reading Completed",
];

export const bills = [
  {
    id: "bill-campus-transit",
    billNumber: "ASG-2026-001",
    title: "Campus Transit Access Resolution",
    billType: "Resolution",
    sponsorSenatorProfileId: "senator-maya",
    assignedCommitteeId: "committee-student-affairs",
    status: "Under Chair/Pro Tempore Review",
    currentRevisionId: "revision-campus-transit-1",
    finalResult: null,
    createdAt: "2026-05-21T15:00:00.000Z",
    updatedAt: "2026-05-21T15:02:00.000Z",
  },
  {
    id: "bill-library-hours",
    billNumber: "ASG-2026-002",
    title: "Library Extended Hours Bill",
    billType: "Bill",
    sponsorSenatorProfileId: "senator-amara",
    assignedCommitteeId: "committee-academic-affairs",
    status: "Rejected for Revision",
    currentRevisionId: "revision-library-hours-1",
    finalResult: null,
    createdAt: "2026-05-22T16:00:00.000Z",
    updatedAt: "2026-05-22T16:20:00.000Z",
  },
  {
    id: "bill-student-fee",
    billNumber: "ASG-2026-003",
    title: "Student Fee Transparency Act",
    billType: "Bill",
    sponsorSenatorProfileId: "senator-jackson",
    assignedCommitteeId: "committee-finance",
    status: "Accepted for First Reading",
    currentRevisionId: "revision-student-fee-1",
    finalResult: null,
    createdAt: "2026-05-23T14:00:00.000Z",
    updatedAt: "2026-05-23T14:35:00.000Z",
  },
  {
    id: "bill-food-security",
    billNumber: "ASG-2026-004",
    title: "Campus Food Security Resolution",
    billType: "Resolution",
    sponsorSenatorProfileId: "senator-maya",
    assignedCommitteeId: "committee-student-affairs",
    status: "First Reading Completed",
    currentRevisionId: "revision-food-security-1",
    finalResult: null,
    createdAt: "2026-05-24T15:00:00.000Z",
    updatedAt: "2026-05-24T16:00:00.000Z",
  },
];

export function findBillById(billId) {
  return bills.find((bill) => bill.id === billId) || null;
}

export function getNextBillNumber() {
  const nextNumber = bills.length + 1;
  return `ASG-2026-${String(nextNumber).padStart(3, "0")}`;
}
