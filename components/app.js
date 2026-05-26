import { renderCommitteeDirectory } from "./committees/committee-directory.js";
import { renderAppLayout } from "./layout/app-layout.js";
import { renderSenatorOnboarding } from "./onboarding/senator-onboarding.js";
import { renderPermissionPanel } from "./permissions/permission-panel.js";
import { users, findUserById } from "../lib/mock/users.js";
import { findSenatorByUserId } from "../lib/mock/senators.js";
import { findMembershipBySenatorId } from "../lib/mock/committee-memberships.js";
import { canSeeAdminControls, isPublicViewer } from "../lib/permissions.js";

export function renderApp(root, context) {
  const currentUser = findUserById(context.currentUserId);
  const senatorProfile = findSenatorByUserId(currentUser.id);
  const membership = senatorProfile
    ? findMembershipBySenatorId(senatorProfile.id)
    : null;

  root.innerHTML = renderAppLayout({
    users,
    currentUser,
    body: `
      <section class="hero" aria-labelledby="page-title">
        <div>
          <p class="eyebrow">Milestone 1</p>
          <h1 id="page-title" class="page-title">Auth, Roles, Senators, and Committees</h1>
          <p class="page-copy">
            This mock portal establishes the identity, role, senator profile, active status,
            committee assignment, committee confirmation, directory, and permission foundation
            for later legislative workflow milestones.
          </p>
        </div>
        <span class="role-badge">${currentUser.role}</span>
      </section>

      <section class="layout-grid" aria-label="Milestone 1 workspace">
        <div class="stack">
          ${renderSenatorOnboarding({
            user: currentUser,
            senatorProfile,
            membership,
          })}
          ${renderPermissionPanel({
            user: currentUser,
            senatorProfile,
            membership,
          })}
          ${
            canSeeAdminControls(currentUser)
              ? `<div class="admin-panel" data-testid="admin-controls">
                  <p class="eyebrow">Admin Placeholder</p>
                  <h2 class="section-title">Future Admin Correction Controls</h2>
                  <p class="card-copy">
                    Admin-only correction flows will be built in a later milestone with audit log entries.
                  </p>
                </div>`
              : ""
          }
        </div>
        <div class="stack">
          ${
            isPublicViewer(currentUser)
              ? `<div class="public-safe" data-testid="public-safe-directory-note">
                  Public-safe mode: committee names, descriptions, chairs, members, and placeholder counts are visible.
                  Admin controls and internal correction details are hidden.
                </div>`
              : ""
          }
          ${renderCommitteeDirectory({ user: currentUser })}
        </div>
      </section>
    `,
  });

  const userSelect = root.querySelector("[data-action='switch-user']");
  userSelect?.addEventListener("change", (event) => {
    context.onUserChange(event.target.value);
  });

  const confirmButton = root.querySelector("[data-action='confirm-committee']");
  confirmButton?.addEventListener("click", async () => {
    const { confirmMembershipForSenator } = await import(
      "../lib/mock/committee-memberships.js"
    );
    confirmMembershipForSenator(senatorProfile.id);
    context.onCommitteeConfirmed();
  });
}
