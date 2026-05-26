import {
  canConfirmOwnCommittee,
  canSeeAdminControls,
  canSubmitBillEventually,
  canViewCommitteeDirectory,
  canViewPublicCommitteeDirectory,
  canVoteEventually,
  isAdmin,
  isCommitteeChair,
  isPublicViewer,
  isReviewer,
  isSenator,
} from "../../lib/permissions.js";

export function renderPermissionPanel({ user, senatorProfile, membership }) {
  const permissions = [
    ["Public viewer", isPublicViewer(user)],
    ["Senator role", isSenator(user)],
    ["Committee chair", isCommitteeChair(user)],
    ["Reviewer", isReviewer(user)],
    ["Admin", isAdmin(user)],
    ["Confirm own committee", canConfirmOwnCommittee(user, senatorProfile, membership)],
    ["Internal committee directory", canViewCommitteeDirectory(user)],
    ["Public committee directory", canViewPublicCommitteeDirectory(user)],
    ["Admin controls", canSeeAdminControls(user)],
    ["Voting eligible placeholder", canVoteEventually(user, senatorProfile)],
    ["Bill submission placeholder", canSubmitBillEventually(user, senatorProfile)],
  ];

  return `
    <article class="card" data-testid="permission-panel">
      <div class="card-header">
        <div>
          <p class="eyebrow">Permission Foundation</p>
          <h2 class="card-title">Current User Access</h2>
          <p class="card-copy">
            Centralized helpers drive this display and can be reused by later workflow milestones.
          </p>
        </div>
      </div>
      <div class="permission-grid">
        ${permissions
          .map(
            ([label, allowed]) => `
              <div class="permission-row">
                <span>${label}</span>
                <span class="chip ${allowed ? "chip-success" : "chip-warning"}">
                  ${allowed ? "Allowed" : "Hidden"}
                </span>
              </div>
            `,
          )
          .join("")}
      </div>
    </article>
  `;
}
