import { committees } from "../../lib/mock/committees.js";
import { findCommitteeReportsByCommitteeId } from "../../lib/mock/committee-reports.js";
import { findMembershipsByCommitteeId } from "../../lib/mock/committee-memberships.js";
import { findSenatorById } from "../../lib/mock/senators.js";
import { bills } from "../../lib/mock/bills.js";
import { escapeHtml } from "../../lib/html.js";
import { hasActiveCommitteeReferral } from "../../lib/workflow.js";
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
        <h1 class="card-title">Committee Directory</h1>
        <p class="card-copy">Committee directory access is not available for the current role.</p>
      </article>
    `;
  }

  const selectedCommittee = committees.find((committee) => committee.isActive) || committees[0];

  return `
    <article class="card" id="committees" data-testid="committee-directory">
      <div class="card-header">
        <div>
          <p class="eyebrow">Committee Directory</p>
          <h2 class="card-title">Standing Committee Assignments</h2>
          <p class="card-copy">
            Review standing committee leadership, confirmed membership, referred legislation, and submitted reports.
          </p>
        </div>
      </div>
      <div class="committee-directory-layout">
        <div class="committee-grid">
          ${committees.map((committee, index) => renderCommitteeCard(committee, user, index === 0)).join("")}
        </div>
        ${renderCommitteeDetailPanel(selectedCommittee, user)}
      </div>
    </article>
  `;
}

function renderCommitteeCard(committee, user, isSelected = false) {
  const chair = committee.chairSenatorProfileId
    ? findSenatorById(committee.chairSenatorProfileId)
    : null;
  const memberships = findMembershipsByCommitteeId(committee.id);
  const reportCount = findCommitteeReportsByCommitteeId(committee.id).length;
  const activeLegislationCount = bills.filter(
    (bill) => hasActiveCommitteeReferral(bill) && bill.assignedCommitteeId === committee.id && !["Passed", "Failed", "Other Final Result", "Public Record Published"].includes(bill.status),
  ).length;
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
    <section class="committee-card committee-summary-card ${committee.isActive ? "" : "inactive"} ${isSelected ? "selected" : ""}" data-committee-id="${escapeHtml(committee.id)}">
      <div class="committee-topline">
        <div>
          <h3 class="committee-name icon-title">
            <span class="material-symbols-outlined" aria-hidden="true">${committeeIcon(committee.name)}</span>
            ${escapeHtml(committee.name)}
          </h3>
          <p class="committee-description">${escapeHtml(committee.description)}</p>
        </div>
        <span class="chip ${committee.isActive ? "chip-success" : "chip-warning"}">
          ${committee.isActive ? "Active" : "Inactive"}
        </span>
      </div>

      <dl class="details-grid">
        ${detail("Chair", chair ? `${chair.firstName} ${chair.lastName}` : "No chair on file")}
        ${detail("Meeting time", committee.meetingTime)}
      </dl>

        <div class="metrics" aria-label="${escapeHtml(committee.name)} activity counts">
        <div class="metric">
          <span class="metric-value">${activeLegislationCount}</span>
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
                      ${escapeHtml(member.name)}${member.role === "chair" ? " · Chair" : ""}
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
              Committee assignment corrections are available from the audited Admin Dashboard.
            </div>`
          : ""
      }
    </section>
  `;
}

function renderCommitteeDetailPanel(committee, user) {
  const chair = committee.chairSenatorProfileId
    ? findSenatorById(committee.chairSenatorProfileId)
    : null;
  const memberships = findMembershipsByCommitteeId(committee.id);
  const reports = findCommitteeReportsByCommitteeId(committee.id);
  const members = memberships
    .map((membership) => {
      const senator = findSenatorById(membership.senatorProfileId);
      return senator ? { senator, membership } : null;
    })
    .filter(Boolean);

  return `
    <aside class="committee-detail-panel">
      <div class="committee-detail-header">
        <div class="committee-icon">
          <span class="material-symbols-outlined" aria-hidden="true">${committeeIcon(committee.name)}</span>
        </div>
        <div>
          <h3>${escapeHtml(committee.name)}</h3>
          <p>${committee.isActive ? "Standing Committee" : "Inactive Committee"}</p>
        </div>
      </div>
      <p class="body-copy">${escapeHtml(committee.description)}</p>
      <dl class="details-grid">
        ${detail("Chair", chair ? `${chair.firstName} ${chair.lastName}` : "No chair on file")}
        ${detail("Meeting time", committee.meetingTime)}
      </dl>
      <section>
        <h4 class="section-title">Roster</h4>
        ${
          members.length
            ? `<ul class="roster-list">
                ${members
                  .map(
                    ({ senator, membership }) => `
                      <li>
                        <span class="avatar">${senator.firstName[0]}${senator.lastName[0]}</span>
                        <span>
                          <strong>${escapeHtml(`${senator.firstName} ${senator.lastName}`)}</strong>
                          <small>${escapeHtml(membership.committeeRole)}${senator.activeStatus === "inactive" ? " · inactive" : ""}</small>
                        </span>
                      </li>
                    `,
                  )
                  .join("")}
              </ul>`
            : `<div class="empty-state">No members are currently listed for this committee.</div>`
        }
      </section>
      <section>
        <h4 class="section-title">Committee Reports</h4>
        ${
          reports.length
            ? `<div class="mini-list">
                ${reports
                  .map((report) => `<div><strong>${escapeHtml(report.reportTitle)}</strong><span>${escapeHtml(report.recommendation)} · ${escapeHtml(report.status)}</span></div>`)
                  .join("")}
              </div>`
            : `<div class="empty-state">No reports are currently listed for this committee.</div>`
        }
      </section>
      ${
        canSeeAdminControls(user)
          ? `<div class="admin-panel">Committee assignment corrections are available from the audited Admin Dashboard.</div>`
          : ""
      }
    </aside>
  `;
}

function committeeIcon(name) {
  if (name.includes("Academic")) return "school";
  if (name.includes("Appropriations")) return "account_balance";
  if (name.includes("Ethics") || name.includes("Internal")) return "gavel";
  if (name.includes("Programming")) return "campaign";
  if (name.includes("Infrastructure")) return "domain";
  if (name.includes("Research")) return "science";
  return "groups";
}

function detail(label, value) {
  return `
    <div class="detail">
      <dt>${escapeHtml(label)}</dt>
      <dd>${escapeHtml(value)}</dd>
    </div>
  `;
}
