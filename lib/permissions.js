export function isPublicViewer(user) {
  return user?.role === "Public Viewer";
}

export function isSenator(user) {
  return [
    "Senator",
    "Committee Chair",
    "Chair of Senate",
    "Pro Tempore",
  ].includes(user?.role);
}

export function isCommitteeChair(user) {
  return user?.role === "Committee Chair";
}

export function isReviewer(user) {
  return isChairOfSenate(user) || isProTempore(user);
}

export function isChairOfSenate(user) {
  return user?.role === "Chair of Senate";
}

export function isProTempore(user) {
  return user?.role === "Pro Tempore";
}

export function isAdmin(user) {
  return user?.role === "Admin";
}

export function canConfirmOwnCommittee(user, senatorProfile, membership) {
  return Boolean(
    isSenator(user) &&
      user.id === senatorProfile?.userId &&
      senatorProfile.activeStatus === "active" &&
      membership?.confirmationStatus === "pending_confirmation",
  );
}

export function canViewCommitteeDirectory(user) {
  return Boolean(user && !isPublicViewer(user));
}

export function canViewPublicCommitteeDirectory(user) {
  return Boolean(user && isPublicViewer(user));
}

export function canSeeAdminControls(user) {
  return isAdmin(user);
}

export function canVoteEventually(user, senatorProfile) {
  return Boolean(
    isSenator(user) &&
      senatorProfile?.activeStatus === "active" &&
      senatorProfile?.votingEligible,
  );
}

export function canSubmitBillEventually(user, senatorProfile) {
  return Boolean(
    isSenator(user) &&
      senatorProfile?.activeStatus === "active" &&
      senatorProfile?.votingEligible,
  );
}
