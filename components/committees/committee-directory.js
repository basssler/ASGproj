import { committees } from "../../lib/mock/committees.js";
import { findCommitteeReportsByCommitteeId } from "../../lib/mock/committee-reports.js";
import { findMembershipsByCommitteeId } from "../../lib/mock/committee-memberships.js";
import { findSenatorById } from "../../lib/mock/senators.js";
import {
  canSeeAdminControls,
  canViewCommitteeDirectory,
  canViewPublicCommitteeDirectory,
} from "../../lib/permissions.js";

export function renderCommitteeDirectory({ user }) {
  const canViewInternal = canViewCommitteeDirectory(user);
  const canViewPublic = canViewPublicCommitteeDirectory(user);

  if (!canViewInternal && !canViewPublic) {
    return `
      <article class="card">
        <h2 class="card-title">Committee Directory</h2>
        <p class="card-copy">Committee directory access is not available for this example user.</p>
      </article>
    `;
  }

  return `
    <article class="card" data-testid="committee-directory">
      <div class="card-header">
        <div>
          <p class="eyebrow">Committee Directory</p>
          <h2 class="card-title">Standing Committee Assignments</h2>
          <p class="card-copy">
            Committees show chairs, members, active legislation placeholders, and committee report counts.
          </p>
        </div>
      </div>
      <div class="directory-list">
        ${committees.map((committee) => renderCommitteeCard(committee, user)).join("")}
      </div>
    </article>
  `;
}

function renderCommitteeCard(committee, user) {
  const chair = committee.chairSenatorProfileId
    ? findSenatorById(committee.chairSenatorProfileId)
    : null;
  const memberships = findMembershipsByCommitteeId(committee.id);
  const reportCount = findCommitteeReportsByCommitteeId(committee.id).length;
  const members = memberships
    .map((membership) => {
      const senator = findSenatorById(membership.senatorProfileId);
      return senator
        ? {
            name: `${senator.firstName} ${senator.lastName}`,
            role: membership.committeeRole,
            activeStatus: senator.activeStatus,
          }
        : null;
    })
    .filter(Boolean);

  return `
    <section class="committee-card ${committee.isActive ? "" : "inactive"}" data-committee-id="${committee.id}">
      <div class="committee-topline">
        <div>
          <h3 class="committee-name">${committee.name}</h3>
          <p class="committee-description">${committee.description}</p>
        </div>
        <span class="chip ${committee.isActive ? "chip-success" : "chip-warning"}">
          ${committee.isActive ? "Active" : "Inactive"}
        </span>
      </div>

      <dl class="details-grid">
        ${detail("Chair", chair ? `${chair.firstName} ${chair.lastName}` : "No chair on file")}
        ${detail("Meeting time", committee.meetingTime)}
      </dl>

      <div class="metrics" aria-label="${committee.name} placeholder counts">
        <div class="metric">
          <span class="metric-value">${committee.activeLegislationCount}</span>
          <span class="metric-label">Active legislation</span>
        </div>
        <div class="metric">
          <span class="metric-value">${reportCount}</span>
          <span class="metric-label">Committee reports</span>
        </div>
      </div>

      <h4 class="section-title">Members</h4>
      ${
        members.length
          ? `<ul class="member-list">
              ${members
                .map(
                  (member) => `
                    <li>
                      ${member.name}${member.role === "chair" ? " - Chair" : ""}
                      ${member.activeStatus === "inactive" ? " - Inactive" : ""}
                    </li>
                  `,
                )
                .join("")}
            </ul>`
          : `<div class="empty-state">No members are currently listed for this committee.</div>`
      }

      ${
        canSeeAdminControls(user)
          ? `<div class="admin-panel" style="margin-top: 14px;" data-testid="admin-committee-placeholder">
              Admin correction placeholder: membership correction requires an audited flow in a later milestone.
            </div>`
          : ""
      }
    </section>
  `;
}

function detail(label, value) {
  return `
    <div class="detail">
      <dt>${label}</dt>
      <dd>${value}</dd>
    </div>
  `;
}
