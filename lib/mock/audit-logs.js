export const auditLogs = [
  {
    id: "audit-library-hours-rejected",
    actorUserId: "user-luis",
    actionType: "bill.review.rejected",
    entityType: "Bill",
    entityId: "bill-library-hours",
    oldValue: "Under Chair/Pro Tempore Review",
    newValue: "Rejected for Revision",
    reason: "Please add fiscal impact details and clarify operational ownership.",
    createdAt: "2026-05-22T16:20:00.000Z",
    metadata: {
      billRevisionId: "revision-library-hours-1",
      placeholder: true,
    },
  },
  {
    id: "audit-student-fee-accepted",
    actorUserId: "user-luis",
    actionType: "bill.review.accepted",
    entityType: "Bill",
    entityId: "bill-student-fee",
    oldValue: "Under Chair/Pro Tempore Review",
    newValue: "Accepted for First Reading",
    reason: "Accepted for First Reading.",
    createdAt: "2026-05-23T14:35:00.000Z",
    metadata: {
      billRevisionId: "revision-student-fee-1",
      placeholder: true,
    },
  },
  {
    id: "audit-food-security-first-reading",
    actorUserId: "user-jackson",
    actionType: "bill.first_reading.completed",
    entityType: "Bill",
    entityId: "bill-food-security",
    oldValue: "Accepted for First Reading",
    newValue: "First Reading Completed",
    reason: "First Reading completed with committee report.",
    createdAt: "2026-05-24T16:00:00.000Z",
    metadata: {
      committeeReportId: "report-food-security-1",
      placeholder: true,
    },
  },
];

export function findAuditLogsByEntity(entityType, entityId) {
  return auditLogs.filter(
    (entry) => entry.entityType === entityType && entry.entityId === entityId,
  );
}
