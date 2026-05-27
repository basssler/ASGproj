import { findCommitteeById } from "../../lib/mock/committees.js";
import { COMMITTEE_RECOMMENDATIONS, findCommitteeReportByBillId } from "../../lib/mock/committee-reports.js";
import { findSenatorById } from "../../lib/mock/senators.js";
import { canCurrentUserCreateCommitteeReport } from "../../lib/workflow.js";
import { formatDate } from "../legislation/legislation-tracker.js";

export function renderCommitteeReportPage({ user, bill }) {
  if (!bill) {
    return `
      <article class="card" data-testid="committee-report-page">
        <h2 class="card-title">Committee Report</h2>
        <div class="empty-state">Select a bill to view committee report context.</div>
      </article>
    `;
  }

  const committee = findCommitteeById(bill.assignedCommitteeId);
  const chair = committee?.chairSenatorProfileId ? findSenatorById(committee.chairSenatorProfileId) : null;
  const report = findCommitteeReportByBillId(bill.id);

  return `
    <article class="card" data-testid="committee-report-page">
      <div class="card-header">
        <div>
          <p class="eyebrow">Committee Report Page</p>
          <h2 class="card-title">${bill.title}</h2>
          <p class="card-copy">${bill.billNumber} - ${committee?.name || "No committee"}</p>
        </div>
      </div>

      <div class="note">
        Committee reports are delivered after First Reading and must be submitted before Second Reading/vote scheduling.
      </div>

      <dl class="details-grid" style="margin-top: 14px;">
        ${detail("Assigned committee", committee?.name || "No committee")}
        ${detail("Committee chair", chair ? `${chair.firstName} ${chair.lastName}` : "No chair on file")}
      </dl>

      ${report ? renderReportSummary(report) : `<div class="empty-state" style="margin-top: 14px;">No committee report has been submitted yet.</div>`}

      ${!report && canCurrentUserCreateCommitteeReport(user, bill) ? renderReportForm(bill) : ""}
    </article>
  `;
}

export function renderReportSummary(report) {
  const submitter = findSenatorByUserIdFallback(report.submittedByUserId);
  return `
    <section class="report-panel" data-testid="committee-report-section">
      <div class="card-header">
        <div>
          <h3 class="section-title">${report.reportTitle}</h3>
          <p class="card-copy">Recommendation: ${report.recommendation}</p>
        </div>
        <span class="chip ${report.status === "submitted" ? "chip-success" : "chip-info"}">${report.status}</span>
      </div>
      <p class="body-copy">${report.reportText}</p>
      <dl class="details-grid">
        ${detail("Amendments summary", report.amendmentsSummary)}
        ${detail("Submitted by", submitter || report.submittedByUserId)}
        ${detail("Submitted date", report.submittedAt ? formatDate(report.submittedAt) : "Not submitted")}
        ${detail("Delivered before Second Reading", report.deliveredBeforeSecondReadingAt ? formatDate(report.deliveredBeforeSecondReadingAt) : "Not delivered")}
      </dl>
    </section>
  `;
}

function renderReportForm(bill) {
  return `
    <form class="form-grid" data-form="committee-report" data-bill-id="${bill.id}" style="margin-top: 14px;">
      <label class="form-field">
        <span class="field-label">Report title</span>
        <input class="input" name="reportTitle" type="text" value="${bill.title} Committee Report" />
      </label>
      <label class="form-field">
        <span class="field-label">Recommendation</span>
        <select class="input" name="recommendation" required>
          ${COMMITTEE_RECOMMENDATIONS.map((value) => `<option value="${value}">${value}</option>`).join("")}
        </select>
      </label>
      <label class="form-field form-field-wide">
        <span class="field-label">Report text</span>
        <textarea class="textarea" name="reportText" rows="4" required></textarea>
      </label>
      <label class="form-field form-field-wide">
        <span class="field-label">Amendments summary</span>
        <textarea class="textarea" name="amendmentsSummary" rows="3"></textarea>
      </label>
      <div class="form-actions">
        <button class="primary-button" type="submit">Submit Committee Report</button>
        <p class="form-message" data-message="committee-report"></p>
      </div>
    </form>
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

function findSenatorByUserIdFallback(userId) {
  const map = {
    "user-senator-maya": "Maya Thompson",
    "user-chair-amara": "Amara Reed",
    "user-luis": "Luis Hernandez",
    "user-jackson": "Jackson Miller",
  };
  return map[userId] || null;
}
