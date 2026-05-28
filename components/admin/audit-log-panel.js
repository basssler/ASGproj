import { canViewAuditLog, getVisibleAuditLogsForUser } from "../../lib/audit.js";
import { formatDate } from "../legislation/legislation-tracker.js";

export function renderAuditLogPanel({ user, limit = 12 } = {}) {
  if (!canViewAuditLog(user)) {
    return `
      <article class="card" data-testid="audit-log-panel">
        <h2 class="card-title">Audit Log</h2>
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
          <h2 class="card-title">Recent Sensitive Actions</h2>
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
    <tr data-audit-log-id="${entry.id}">
      <td>${entry.actionType}</td>
      <td>${entry.entityType}: ${entry.entityId}</td>
      <td>${entry.actorUserId}</td>
      <td>${entry.reason}</td>
      <td>${formatDate(entry.createdAt)}</td>
    </tr>
  `;
}
