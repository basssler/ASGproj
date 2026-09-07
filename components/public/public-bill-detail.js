import { getPublicBillRecordByBillId, getPublicBillRecords } from "../../lib/public-records.js";
import { formatDate } from "../legislation/legislation-tracker.js";
import { escapeHtml } from "../../lib/html.js";

export function renderPublicBillDetail({ billId } = {}) {
  const record = billId ? getPublicBillRecordByBillId(billId) : getPublicBillRecords()[0];

  if (!record) {
    return `
      <article class="card" data-testid="public-bill-detail" id="public-bill-detail">
        <div class="card-header">
          <div>
            <p class="eyebrow">Public Record</p>
            <h1 class="card-title">No Published Record Selected</h1>
            <p class="card-copy">Published final records will appear here after authorized publication.</p>
          </div>
        </div>
        <div class="empty-state">No public bill detail is available.</div>
      </article>
    `;
  }

  return `
    <article class="card public-record-card" data-testid="public-bill-detail" id="public-bill-detail" data-public-record-id="${escapeHtml(record.id)}">
      <div class="card-header">
        <div>
          <p class="eyebrow">Public Record</p>
          <h1 class="card-title">${escapeHtml(record.billNumber)}: ${escapeHtml(record.title)}</h1>
          <p class="card-copy">${escapeHtml(record.sponsor)} · ${escapeHtml(record.committee)}</p>
        </div>
        <span class="chip ${record.finalResult === "Passed" ? "chip-success" : "chip-danger"}">${escapeHtml(record.finalResult)}</span>
      </div>

      <div class="public-record-bento">
        <section class="result-summary-card">
          <p class="eyebrow">Final Result</p>
          <strong>${escapeHtml(record.finalResult)}</strong>
          <span>${escapeHtml(record.publicStatus)}</span>
        </section>
        <section class="result-totals-card">
          ${resultStat("Yes", record.voteTotals.yesCount, "success")}
          ${resultStat("No", record.voteTotals.noCount, "danger")}
          ${resultStat("Abstain", record.voteTotals.abstainCount, "")}
          ${resultStat("Present", record.voteTotals.presentCount, "")}
        </section>
      </div>

      <dl class="details-grid">
        ${detail("Published", formatDate(record.publishedAt))}
        ${detail("Session", record.session || "No session")}
        ${detail("Closed", record.closedAt ? formatDate(record.closedAt) : "Not recorded")}
        ${detail("Vote reference", record.voteSessionId)}
        ${detail("Quorum", record.voteTotals.quorumMet ? "Met" : "Not met")}
      </dl>

      <section class="panel-card">
        <h3 class="section-title">Public Summary</h3>
        <p class="body-copy">${escapeHtml(record.summary)}</p>
      </section>

      <section class="report-panel">
        <h3 class="section-title">Final Vote Totals</h3>
        <dl class="details-grid">
          ${detail("Yes", record.voteTotals.yesCount)}
          ${detail("No", record.voteTotals.noCount)}
          ${detail("Abstain", record.voteTotals.abstainCount)}
          ${detail("Present", record.voteTotals.presentCount)}
          ${detail("Quorum", record.voteTotals.quorumMet ? "Met" : "Not met")}
          ${detail("Required", `${record.voteTotals.quorumRequired} senators`)}
        </dl>
      </section>

      ${
        record.committeeReportRecommendation
          ? `<section class="report-panel">
              <h3 class="section-title">Committee Report Recommendation</h3>
              <p class="body-copy"><strong>${escapeHtml(record.committeeReportRecommendation)}</strong></p>
              <p class="body-copy">${escapeHtml(record.committeeReportSummary)}</p>
            </section>`
          : ""
      }

      <section class="report-panel">
        <h3 class="section-title">Public Roll-Call Record</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Senator</th>
                <th>Constituency</th>
                <th>Committee</th>
                <th>Vote</th>
                <th>Submitted</th>
              </tr>
            </thead>
            <tbody>
              ${record.rollCall.map((item) => `
                <tr>
                  <td>${escapeHtml(item.displayName)}</td>
                  <td>${escapeHtml(item.constituency)}</td>
                  <td>${escapeHtml(item.committee)}</td>
                  <td>${escapeHtml(item.choice)}</td>
                  <td>${formatDate(item.submittedAt)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="note">
          <h3 class="section-title">Record Certification</h3>
        <p class="body-copy">Published on ${formatDate(record.publishedAt)} by an authorized Senate operator. Any correction must preserve the original record and include an audit reason.</p>
      </section>
    </article>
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

function resultStat(label, value, tone) {
  return `
    <div class="result-stat ${tone}">
      <span>${label}</span>
      <strong>${value}</strong>
    </div>
  `;
}
