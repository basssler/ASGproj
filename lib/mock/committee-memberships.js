export const committeeMemberships = [
  {
    id: "membership-maya-student-affairs",
    senatorProfileId: "senator-maya",
    committeeId: "committee-student-affairs",
    committeeRole: "chair",
    confirmationStatus: "pending_confirmation",
    confirmedAt: null,
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-20T09:00:00.000Z",
  },
  {
    id: "membership-amara-academic",
    senatorProfileId: "senator-amara",
    committeeId: "committee-academic-affairs",
    committeeRole: "chair",
    confirmationStatus: "self_confirmed",
    confirmedAt: "2026-05-18T14:30:00.000Z",
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-20T09:00:00.000Z",
  },
  {
    id: "membership-luis-finance",
    senatorProfileId: "senator-luis",
    committeeId: "committee-finance",
    committeeRole: "chair",
    confirmationStatus: "admin_verified",
    confirmedAt: "2026-05-18T14:30:00.000Z",
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-20T09:00:00.000Z",
  },
  {
    id: "membership-jackson-rules",
    senatorProfileId: "senator-jackson",
    committeeId: "committee-rules",
    committeeRole: "chair",
    confirmationStatus: "admin_verified",
    confirmedAt: "2026-05-18T14:30:00.000Z",
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-20T09:00:00.000Z",
  },
];

export function findMembershipBySenatorId(senatorProfileId) {
  return (
    committeeMemberships.find(
      (membership) => membership.senatorProfileId === senatorProfileId,
    ) || null
  );
}

export function findMembershipsByCommitteeId(committeeId) {
  return committeeMemberships.filter(
    (membership) => membership.committeeId === committeeId,
  );
}

export function confirmMembershipForSenator(senatorProfileId) {
  const membership = findMembershipBySenatorId(senatorProfileId);

  if (!membership || membership.confirmationStatus !== "pending_confirmation") {
    return membership;
  }

  membership.confirmationStatus = "self_confirmed";
  membership.confirmedAt = new Date().toISOString();
  membership.updatedAt = membership.confirmedAt;

  return membership;
}
