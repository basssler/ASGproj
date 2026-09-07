import { exportAuditLogsJson, exportPublicBillRecordsJson, exportSenatorRosterJson } from "../../lib/admin.js";
import { getAuditLogs } from "../../lib/audit.js";
import { bills, BILL_STATUSES } from "../../lib/mock/bills.js";
import { getActiveCommittees } from "../../lib/mock/committees.js";
import { findMembershipBySenatorId } from "../../lib/mock/committee-memberships.js";
import { publicBillRecords } from "../../lib/mock/public-bill-records.js";
import { senators } from "../../lib/mock/senators.js";
import { voteSessions } from "../../lib/mock/vote-sessions.js";
import { canSeeAdminControls } from "../../lib/permissions.js";
import { getWorkflowExceptions } from "../../lib/workflow-audit.js";
import { escapeHtml } from "../../lib/html.js";
import { renderAuditLogPanel } from "./audit-log-panel.js";
import { renderWorkflowExceptionsPanel } from "./workflow-exceptions-panel.js";
import { formatDate } from "../legislation/legislation-tracker.js";

export function renderAdminDashboard({ user }) {
  if (!canSeeAdminControls(user)) return "";

  const pendingMemberships = senators
    .map((senator) => ({ senator, membership: findMembershipBySenatorId(senator.id) }))
    .filter((item) => !item.membership || item.membership.confirmationStatus === "pending_confirmation");
  const inactiveCount = senators.filter((senator) => senator.activeStatus !== "active" || !senator.votingEligible).length;
  const closedVotes = voteSessions.filter((session) => session.status === "Closed");
  const exceptions = getWorkflowExceptions();

  return `
    <article class="card" data-testid="admin-dashboard" id="admin-dashboard">
      <div class="card-header">
        <div>
          <p class="eyebrow">Administrative Oversight</p>
          <h1 class="card-title">Administrative Oversight</h1>
          <p class="card-copy">Correction actions require a reason and create append-only audit entries.</p>
        </div>
        <span class="chip chip-success">Admin Only</span>
      </div>
      <div class="metrics">
        ${metric(pendingMemberships.length, "Pending profile/committee issues")}
        ${metric(inactiveCount, "Inactive or ineligible senators")}
        ${metric(exceptions.length, "Workflow warnings")}
        ${metric(publicBillRecords.length, "Published public records")}
      </div>
    </article>

    <article class="card" data-testid="admin-correction-shortcuts">
      <div class="card-header">
        <div>
          <p class="eyebrow">Correction Shortcuts</p>
          <h2 class="card-title">Audited Correction Flows</h2>
          <p class="card-copy">Every correction requires a reason and creates an audit entry.</p>
        </div>
      </div>
      <div class="directory-list">
        ${renderSenatorStatusCorrection()}
        ${renderCommitteeAssignmentCorrection()}
        ${renderBillMetadataCorrection()}
        ${renderClosedVoteCorrection(closedVotes)}
        ${renderPublicRecordCorrection()}
      </div>
    </article>

    <article class="card" data-testid="admin-status-overview">
      <div class="card-header">
        <div>
          <p class="eyebrow">Senator Roster</p>
          <h2 class="card-title">Active / Inactive Status Overview</h2>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Senator</th>
              <th>Status</th>
              <th>Voting eligible</th>
              <th>Committee</th>
            </tr>
          </thead>
          <tbody>
            ${senators.map(renderSenatorRow).join("")}
          </tbody>
        </table>
      </div>
    </article>

    <article class="card" data-testid="admin-record-overview">
      <div class="card-header">
        <div>
          <p class="eyebrow">Record Review</p>
          <h2 class="card-title">Closed Votes And Published Records</h2>
        </div>
      </div>
      <div class="details-grid">
        ${detail("Closed vote records needing review", `${closedVotes.length} closed sessions`)}
        ${detail("Published public records", `${publicBillRecords.length} records`)}
      </div>
      <div class="directory-list" style="margin-top: 12px;">
        ${closedVotes.map((session) => `<div class="note">${escapeHtml(session.id)}: ${escapeHtml(session.finalResult || "Result missing")} closed ${escapeHtml(session.closedAt ? formatDate(session.closedAt) : "without close time")}</div>`).join("") || `<div class="empty-state">No closed vote records yet.</div>`}
      </div>
    </article>

    ${renderWorkflowExceptionsPanel()}
    ${renderAuditLogPanel({ user })}

    <article class="card" data-testid="admin-export-tools">
      <div class="card-header">
        <div>
          <p class="eyebrow">Readiness Exports</p>
          <h2 class="card-title">Record Export Preview</h2>
          <p class="card-copy">Review payload readiness before server-backed exports are connected.</p>
        </div>
      </div>
      <dl class="details-grid">
        ${detail("Public records JSON bytes", exportPublicBillRecordsJson(publicBillRecords).length)}
        ${detail("Audit logs JSON bytes", exportAuditLogsJson(getAuditLogs()).length)}
        ${detail("Senator roster JSON bytes", exportSenatorRosterJson(senators).length)}
      </dl>
    </article>
  `;
}

function renderSenatorStatusCorrection() {
  return `
    <form class="admin-panel form-grid" data-form="admin-senator-status-correction" data-testid="senator-status-correction-form">
      <h3 class="section-title form-field-wide">Senator Active Status Correction</h3>
      ${senatorSelect("senatorProfileId")}
      <label class="form-field">
        <span class="field-label">Active status</span>
        <select class="select" name="activeStatus">
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </label>
      <label class="form-field">
        <span class="field-label">Voting eligible</span>
        <select class="select" name="votingEligible">
          <option value="true">Yes</option>
          <option value="false">No</option>
        </select>
      </label>
      ${reasonField()}
      ${submitRow("Correct Senator Status", "admin-senator-status")}
    </form>
  `;
}

function renderCommitteeAssignmentCorrection() {
  return `
    <form class="admin-panel form-grid" data-form="admin-committee-assignment-correction" data-testid="committee-assignment-correction-form">
      <h3 class="section-title form-field-wide">Committee Assignment Correction</h3>
      ${senatorSelect("senatorProfileId")}
      ${committeeSelect("committeeId")}
      ${reasonField()}
      ${submitRow("Correct Committee Assignment", "admin-committee-assignment")}
    </form>
  `;
}

function renderBillMetadataCorrection() {
  return `
    <form class="admin-panel form-grid" data-form="admin-bill-metadata-correction" data-testid="bill-metadata-correction-form">
      <h3 class="section-title form-field-wide">Bill Metadata Correction</h3>
      ${billSelect("billId")}
      <label class="form-field">
        <span class="field-label">Corrected title</span>
        <input class="input" name="title" type="text" placeholder="Leave blank to keep current title" />
      </label>
      ${senatorSelect("sponsorSenatorProfileId", "Sponsor", true)}
      ${committeeSelect("assignedCommitteeId", "Committee", true)}
      <label class="form-field">
        <span class="field-label">Status</span>
        <select class="select" name="status">
          <option value="">Keep current status</option>
          ${BILL_STATUSES.map((status) => `<option value="${escapeHtml(status)}">${escapeHtml(status)}</option>`).join("")}
        </select>
      </label>
      ${reasonField()}
      ${submitRow("Correct Bill Metadata", "admin-bill-metadata")}
    </form>
  `;
}

function renderClosedVoteCorrection(closedVotes) {
  return `
    <form class="admin-panel form-grid" data-form="admin-closed-vote-correction" data-testid="closed-vote-correction-form">
        <h3 class="section-title form-field-wide">Closed Vote Correction Request</h3>
      <label class="form-field">
        <span class="field-label">Closed vote</span>
        <select class="select" name="voteSessionId">
          ${closedVotes.map((session) => `<option value="${escapeHtml(session.id)}">${escapeHtml(session.id)} - ${escapeHtml(session.finalResult || "Result missing")}</option>`).join("")}
        </select>
      </label>
      <label class="form-field">
        <span class="field-label">Field</span>
        <select class="select" name="field">
          <option value="finalResult">finalResult</option>
          <option value="yesCount">yesCount</option>
          <option value="noCount">noCount</option>
          <option value="abstainCount">abstainCount</option>
          <option value="presentCount">presentCount</option>
        </select>
      </label>
      <label class="form-field">
        <span class="field-label">Corrected value</span>
        <input class="input" name="correctedValue" type="text" required />
      </label>
      ${reasonField()}
        ${submitRow("Record Vote Correction Request", "admin-closed-vote")}
    </form>
  `;
}

function renderPublicRecordCorrection() {
  return `
    <form class="admin-panel form-grid" data-form="admin-public-record-correction" data-testid="public-record-correction-form">
        <h3 class="section-title form-field-wide">Public Record Correction Request</h3>
      <label class="form-field">
        <span class="field-label">Public record</span>
        <select class="select" name="publicRecordId">
          ${publicBillRecords.map((record) => `<option value="${escapeHtml(record.id)}">${escapeHtml(record.id)} - ${escapeHtml(record.finalResult)}</option>`).join("")}
        </select>
      </label>
      ${reasonField()}
      ${submitRow("Flag Public Record Correction", "admin-public-record")}
    </form>
  `;
}

function senatorSelect(name, label = "Senator", includeKeepOption = false) {
  return `
    <label class="form-field">
      <span class="field-label">${escapeHtml(label)}</span>
      <select class="select" name="${escapeHtml(name)}">
        ${includeKeepOption ? `<option value="">Keep current ${escapeHtml(label.toLowerCase())}</option>` : ""}
        ${senators.map((senator) => `<option value="${escapeHtml(senator.id)}">${escapeHtml(senator.firstName)} ${escapeHtml(senator.lastName)}</option>`).join("")}
      </select>
    </label>
  `;
}

function committeeSelect(name, label = "Committee", includeKeepOption = false) {
  return `
    <label class="form-field">
      <span class="field-label">${escapeHtml(label)}</span>
      <select class="select" name="${escapeHtml(name)}">
        ${includeKeepOption ? `<option value="">Keep current ${escapeHtml(label.toLowerCase())}</option>` : ""}
        ${getActiveCommittees().map((committee) => `<option value="${escapeHtml(committee.id)}">${escapeHtml(committee.name)}</option>`).join("")}
      </select>
    </label>
  `;
}

function billSelect(name) {
  return `
    <label class="form-field">
      <span class="field-label">Bill</span>
      <select class="select" name="${escapeHtml(name)}">
        ${bills.map((bill) => `<option value="${escapeHtml(bill.id)}">${escapeHtml(bill.billNumber || "Number pending")} - ${escapeHtml(bill.title)}</option>`).join("")}
      </select>
    </label>
  `;
}

function reasonField() {
  return `
    <label class="form-field form-field-wide">
      <span class="field-label">Required correction reason</span>
      <textarea class="textarea" name="reason" rows="3" required></textarea>
    </label>
  `;
}

function submitRow(label, messageKey) {
  return `
    <div class="form-actions">
      <button class="primary-button" type="submit">${escapeHtml(label)}</button>
      <p class="form-message" data-message="${escapeHtml(messageKey)}"></p>
    </div>
  `;
}

function renderSenatorRow(senator) {
  const membership = findMembershipBySenatorId(senator.id);
  const committee = getActiveCommittees().find((item) => item.id === membership?.committeeId);
  return `
    <tr>
      <td>${escapeHtml(senator.firstName)} ${escapeHtml(senator.lastName)}</td>
      <td>${escapeHtml(senator.activeStatus)}</td>
      <td>${senator.votingEligible ? "Yes" : "No"}</td>
      <td>${escapeHtml(committee?.name || "No committee")}</td>
    </tr>
  `;
}

function metric(value, label) {
  return `
    <div class="metric">
      <span class="metric-value">${escapeHtml(value)}</span>
      <span class="metric-label">${escapeHtml(label)}</span>
    </div>
  `;
}

function detail(label, value) {
  return `
    <div class="detail">
      <dt>${escapeHtml(label)}</dt>
      <dd>${escapeHtml(value)}</dd>
    </div>
  `;
}
