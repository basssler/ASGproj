export const committeeMemberships = [
  membership("membership-maya-campus-life", "senator-maya", "committee-campus-life", "chair", "self_confirmed", "2026-08-18T14:30:00.000Z"),
  membership("membership-amara-academics", "senator-amara", "committee-academics", "chair", "self_confirmed", "2026-08-18T14:30:00.000Z"),
  membership("membership-luis-internal-affairs", "senator-luis", "committee-internal-affairs", "member", "admin_verified", "2026-08-18T14:30:00.000Z"),
  membership("membership-jackson-research", "senator-jackson", "committee-research", "chair", "admin_verified", "2026-08-18T14:30:00.000Z"),
];

export function findMembershipBySenatorId(senatorProfileId) {
  return committeeMemberships.find((membershipItem) => membershipItem.senatorProfileId === senatorProfileId) || null;
}

export function findMembershipsByCommitteeId(committeeId) {
  return committeeMemberships.filter((membershipItem) => membershipItem.committeeId === committeeId);
}

export function confirmMembershipForSenator(senatorProfileId) {
  const membershipItem = findMembershipBySenatorId(senatorProfileId);

  if (!membershipItem || membershipItem.confirmationStatus !== "pending_confirmation") {
    return membershipItem;
  }

  membershipItem.confirmationStatus = "self_confirmed";
  membershipItem.confirmedAt = new Date().toISOString();
  membershipItem.updatedAt = membershipItem.confirmedAt;

  return membershipItem;
}

function membership(id, senatorProfileId, committeeId, committeeRole, confirmationStatus, confirmedAt = null) {
  return {
    id,
    senatorProfileId,
    committeeId,
    committeeRole,
    confirmationStatus,
    confirmedAt,
    createdAt: "2026-08-15T14:00:00.000Z",
    updatedAt: confirmedAt || "2026-08-15T14:00:00.000Z",
  };
}
