import { canViewAuditLog, getVisibleAuditLogsForUser } from "../../lib/audit.js";
import { escapeHtml } from "../../lib/html.js";
import { formatDate } from "../legislation/legislation-tracker.js";

export function renderAuditLogPanel({ user, limit = 12, headingLevel = 2 } = {}) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  if (!canViewAuditLog(user)) {
    return `
      <article class="card" data-testid="audit-log-panel">
        <${Heading} class="card-title">Audit Log</${Heading}>
        <div class="empty-state">Audit log access is restricted.</div>
      </article>
    `;
  }

  const logs = getVisibleAuditLogsForUser(user).slice(0, limit);
  return `
    <article class="card" data-testid="audit-log-panel">
      <div class="card-header">
        <div>
          <p class="eyebrow">Audit Log</p>
          <${Heading} class="card-title">Recent Sensitive Actions</${Heading}>
          <p class="card-copy">Append-only records for workflow and correction actions.</p>
        </div>
      </div>
      ${
        logs.length
          ? `<div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>Entity</th>
                    <th>Actor</th>
                    <th>Reason</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  ${logs.map(renderAuditRow).join("")}
                </tbody>
              </table>
            </div>`
          : `<div class="empty-state">No audit entries exist yet.</div>`
      }
    </article>
  `;
}

function renderAuditRow(entry) {
  return `
    <tr data-audit-log-id="${escapeHtml(entry.id)}">
      <td>${escapeHtml(entry.actionType)}</td>
      <td>${escapeHtml(entry.entityType)}: ${escapeHtml(entry.entityId)}</td>
      <td>${escapeHtml(entry.actorUserId)}</td>
      <td>${escapeHtml(entry.reason)}</td>
      <td>${formatDate(entry.createdAt)}</td>
    </tr>
  `;
}
