import { getActiveCommittees } from "../../lib/mock/committees.js";
import { getBillSessions } from "../../lib/mock/bills.js";
import { filterPublicBillRecords, searchPublicBillRecords } from "../../lib/public-records.js";
import { formatDate } from "../legislation/legislation-tracker.js";
import { escapeHtml } from "../../lib/html.js";

export function renderPublicBillArchive({ query = "", result = "All", committeeId = "All", session = "All" } = {}) {
  const searched = searchPublicBillRecords(query);
  const filteredIds = new Set(filterPublicBillRecords({ result, committeeId, session }).map((record) => record.id));
  const records = searched.filter((record) => filteredIds.has(record.id));

  return `
    <article class="card" data-testid="public-bill-archive" id="public-archive">
      <div class="card-header">
        <div>
          <p class="eyebrow">Public Archive</p>
          <h1 class="card-title">Published Bill Records</h1>
          <p class="card-copy">Search final public records after publication. Rejected drafts and private notes are excluded.</p>
        </div>
      </div>
      <form class="form-grid" data-form="public-archive-filter">
        <label class="form-field form-field-wide">
          <span class="field-label">Search public records</span>
          <input class="input" name="publicRecordSearch" type="search" value="${escapeHtml(query)}" placeholder="Search bill number, title, sponsor, committee, or result" />
        </label>
        <label class="form-field">
          <span class="field-label">Status / result</span>
          <select class="select" name="publicRecordResult">
            ${["All", "Passed", "Failed", "Other Final Result"].map((item) => `<option value="${item}" ${item === result ? "selected" : ""}>${item}</option>`).join("")}
          </select>
        </label>
        <label class="form-field">
          <span class="field-label">Session</span>
          <select class="select" name="publicRecordSession">
            <option value="All" ${session === "All" ? "selected" : ""}>All Sessions</option>
            ${getBillSessions().map((item) => `<option value="${item}" ${item === session ? "selected" : ""}>${item}</option>`).join("")}
          </select>
        </label>
        <label class="form-field">
          <span class="field-label">Committee</span>
          <select class="select" name="publicRecordCommittee">
            <option value="All" ${committeeId === "All" ? "selected" : ""}>All</option>
            ${getActiveCommittees().map((committee) => `<option value="${committee.id}" ${committee.id === committeeId ? "selected" : ""}>${committee.name}</option>`).join("")}
          </select>
        </label>
        <div class="form-actions">
          <button class="primary-button" type="submit">Apply Filters</button>
        </div>
      </form>
      <hr class="divider" />
      ${
        getPublicArchiveEmptyState({ query, records })
      }
    </article>
  `;
}

function getPublicArchiveEmptyState({ query, records }) {
  if (!records.length && !query) {
    return `<div class="empty-state">No public bill records have been published yet.</div>`;
  }
  if (!records.length) {
    return `<div class="empty-state">No public records match the current search or filters.</div>`;
  }
  return `
    <div class="directory-list">
      ${records.map(renderRecordCard).join("")}
    </div>
  `;
}

function renderRecordCard(record) {
  return `
    <section class="committee-card" data-testid="public-bill-card" data-public-record-id="${escapeHtml(record.id)}">
      <div class="committee-topline">
        <div>
          <h3 class="committee-name">${escapeHtml(record.billNumber)}: ${escapeHtml(record.title)}</h3>
          <p class="committee-description">${escapeHtml(record.sponsor)} · ${escapeHtml(record.committee)}</p>
        </div>
        <span class="chip ${record.finalResult === "Passed" ? "chip-success" : "chip-danger"}">${escapeHtml(record.finalResult)}</span>
      </div>
      <dl class="details-grid">
        ${detail("Public status", record.publicStatus)}
        ${detail("Published", formatDate(record.publishedAt))}
        ${detail("Session", record.session || "No session")}
        ${detail("Committee", record.committee)}
        ${detail("Bill ID", record.billNumber)}
      </dl>
      <p class="body-copy">${escapeHtml(record.summary)}</p>
      <a class="secondary-button compact-link" href="#/public/bills/${escapeHtml(record.billId)}">View Record</a>
    </section>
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
