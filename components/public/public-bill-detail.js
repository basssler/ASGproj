import { getPublicBillRecordByBillId, getPublicBillRecords } from "../../lib/public-records.js";
import { formatDate } from "../legislation/legislation-tracker.js";

export function renderPublicBillDetail({ billId } = {}) {
  const record = billId ? getPublicBillRecordByBillId(billId) : getPublicBillRecords()[0];

  if (!record) {
    return `
      <article class="card" data-testid="public-bill-detail" id="public-bill-detail">
        <div class="card-header">
          <div>
            <p class="eyebrow">Public Record</p>
            <h2 class="card-title">No Published Record Selected</h2>
            <p class="card-copy">Published final records will appear here after authorized publication.</p>
          </div>
        </div>
        <div class="empty-state">No public bill detail is available.</div>
      </article>
    `;
  }

  return `
    <article class="card" data-testid="public-bill-detail" id="public-bill-detail" data-public-record-id="${record.id}">
      <div class="card-header">
        <div>
          <p class="eyebrow">Public Record</p>
          <h2 class="card-title">${record.billNumber}: ${record.title}</h2>
          <p class="card-copy">${record.sponsor} - ${record.committee}</p>
        </div>
        <span class="chip ${record.finalResult === "Passed" ? "chip-success" : "chip-danger"}">${record.finalResult}</span>
      </div>

      <dl class="details-grid">
        ${detail("Public status", record.publicStatus)}
        ${detail("Published", formatDate(record.publishedAt))}
        ${detail("Closed", record.closedAt ? formatDate(record.closedAt) : "Not recorded")}
        ${detail("Vote reference", record.voteSessionId)}
      </dl>

      <section>
        <h3 class="section-title">Public Summary</h3>
        <p class="body-copy">${record.summary}</p>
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
              <p class="body-copy"><strong>${record.committeeReportRecommendation}</strong></p>
              <p class="body-copy">${record.committeeReportSummary}</p>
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
                  <td>${item.displayName}</td>
                  <td>${item.constituency}</td>
                  <td>${item.committee}</td>
                  <td>${item.choice}</td>
                  <td>${formatDate(item.submittedAt)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="note">
        <h3 class="section-title">Certification Placeholder</h3>
        <p class="body-copy">Published by ${record.publishedByUserId} on ${formatDate(record.publishedAt)}. Formal certification workflow remains a later hardening item.</p>
      </section>
    </article>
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
