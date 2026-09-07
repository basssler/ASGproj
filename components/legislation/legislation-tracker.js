import { findCommitteeById, committees } from "../../lib/mock/committees.js";
import { findSenatorById } from "../../lib/mock/senators.js";
import { getVisibleBillsForUser, BILL_STATUSES, canCurrentUserCreateCommitteeReport, hasActiveCommitteeReferral } from "../../lib/workflow.js";
import { renderCommitteeReportPage } from "../committees/committee-report-page.js";
import { bills, getBillSessions } from "../../lib/mock/bills.js";
import { escapeHtml } from "../../lib/html.js";

// Keep search filters in ESM module scope to preserve search queries between renders
let legislationSearchQuery = "";
let legislationSortBy = "updatedAt-desc";
let legislationStatusFilter = "All";
let legislationCommitteeFilter = "All";
let legislationSessionFilter = "All";

export function renderLegislationTracker({ user, selectedBillId, publicMode = false }) {
  // Use a copy to avoid mutating the original mock bills array in-place
  let billsToRender = [...getVisibleBillsForUser(user)];

  // Search filter
  if (legislationSearchQuery) {
    const q = legislationSearchQuery.toLowerCase();
    billsToRender = billsToRender.filter(b => 
      b.title.toLowerCase().includes(q) || 
      String(b.billNumber || "").toLowerCase().includes(q)
    );
  }

  // Status filter
  if (legislationStatusFilter !== "All") {
    billsToRender = billsToRender.filter(b => b.status === legislationStatusFilter);
  }

  // Committee filter
  if (legislationCommitteeFilter !== "All") {
    billsToRender = billsToRender.filter(b => b.assignedCommitteeId === legislationCommitteeFilter);
  }

  // Session filter
  if (legislationSessionFilter !== "All") {
    billsToRender = billsToRender.filter(b => b.session === legislationSessionFilter);
  }

  // Sorting
  if (legislationSortBy === "updatedAt-desc") {
    billsToRender.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  } else if (legislationSortBy === "updatedAt-asc") {
    billsToRender.sort((a, b) => new Date(a.updatedAt) - new Date(b.updatedAt));
  } else if (legislationSortBy === "billNumber-asc") {
    billsToRender.sort((a, b) => String(a.billNumber || "").localeCompare(String(b.billNumber || ""), undefined, { numeric: true }));
  } else if (legislationSortBy === "billNumber-desc") {
    billsToRender.sort((a, b) => String(b.billNumber || "").localeCompare(String(a.billNumber || ""), undefined, { numeric: true }));
  } else if (legislationSortBy === "session-desc") {
    billsToRender.sort((a, b) => String(b.session).localeCompare(String(a.session)) || new Date(b.updatedAt) - new Date(a.updatedAt));
  } else if (legislationSortBy === "session-asc") {
    billsToRender.sort((a, b) => String(a.session).localeCompare(String(b.session)) || new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  const rowsHtml = billsToRender.map((bill) => renderBillRow(bill, selectedBillId, publicMode)).join("");

  const tableHtml = billsToRender.length ? `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Bill</th>
            <th>Title</th>
            <th>Sponsor</th>
            <th>Session</th>
            <th>Committee</th>
            <th>Status</th>
            <th>Last updated</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>
  ` : `<div class="empty-state">No matching legislation is available.</div>`;

  // Look for any bills requiring a committee report from the current user (if they are chair of that committee)
  const pendingReportsHtml = [];
  if (user && user.role !== "Public Viewer") {
    for (const b of bills) {
      if (b.status === "Committee Report Pending" && canCurrentUserCreateCommitteeReport(user, b)) {
        pendingReportsHtml.push(`
          <div style="margin-top: 18px;">
            ${renderCommitteeReportPage({ user, bill: b })}
          </div>
        `);
      }
    }
  }

  return `
    <article class="card" style="margin-bottom: 16px;">
      <form class="form-grid" data-form="legislation-filter" style="padding-bottom: 0;">
        <label class="form-field">
          <span class="field-label">Search Title/Number</span>
          <input class="input" name="legislationSearch" type="search" value="${escapeHtml(legislationSearchQuery)}" placeholder="Search bill number or title" />
        </label>
        <label class="form-field">
          <span class="field-label">Status</span>
          <select class="select" name="legislationStatus">
            <option value="All" ${legislationStatusFilter === "All" ? "selected" : ""}>All Statuses</option>
            ${BILL_STATUSES.map(status => `<option value="${status}" ${legislationStatusFilter === status ? "selected" : ""}>${status}</option>`).join("")}
          </select>
        </label>
        <label class="form-field">
          <span class="field-label">Committee</span>
          <select class="select" name="legislationCommittee">
            <option value="All" ${legislationCommitteeFilter === "All" ? "selected" : ""}>All Committees</option>
            ${committees.map(c => `<option value="${c.id}" ${legislationCommitteeFilter === c.id ? "selected" : ""}>${c.name}</option>`).join("")}
          </select>
        </label>
        <label class="form-field">
          <span class="field-label">Session</span>
          <select class="select" name="legislationSession">
            <option value="All" ${legislationSessionFilter === "All" ? "selected" : ""}>All Sessions</option>
            ${getBillSessions().map(session => `<option value="${session}" ${legislationSessionFilter === session ? "selected" : ""}>${session}</option>`).join("")}
          </select>
        </label>
        <label class="form-field">
          <span class="field-label">Sort by</span>
          <select class="select" name="legislationSort">
            <option value="updatedAt-desc" ${legislationSortBy === "updatedAt-desc" ? "selected" : ""}>Last Updated (Newest)</option>
            <option value="updatedAt-asc" ${legislationSortBy === "updatedAt-asc" ? "selected" : ""}>Last Updated (Oldest)</option>
            <option value="billNumber-asc" ${legislationSortBy === "billNumber-asc" ? "selected" : ""}>Bill Number (Ascending)</option>
            <option value="billNumber-desc" ${legislationSortBy === "billNumber-desc" ? "selected" : ""}>Bill Number (Descending)</option>
            <option value="session-desc" ${legislationSortBy === "session-desc" ? "selected" : ""}>Session (Newest)</option>
            <option value="session-asc" ${legislationSortBy === "session-asc" ? "selected" : ""}>Session (Oldest)</option>
          </select>
        </label>
        <div class="form-actions" style="margin-top: 12px;">
          <button class="primary-button" type="submit">Apply Filters</button>
        </div>
      </form>
    </article>

    <article class="card" id="legislation" data-testid="legislation-tracker">
      <div class="card-header">
        <div>
          <p class="eyebrow">${publicMode ? "Public Legislative Journal" : "Legislation Tracker"}</p>
          <h1 class="card-title">${publicMode ? "Active Public Legislation" : "Legislation Status and Next Action"}</h1>
          <p class="card-copy">
            ${publicMode
              ? "Accepted legislation is published here through final consideration. Private drafts and return notes are never shown."
              : "Track filing, Chair review, readings, committee referral, committee reports, and final consideration."}
          </p>
        </div>
      </div>
      ${tableHtml}
    </article>

    ${pendingReportsHtml.join("")}
  `;
}

function renderBillRow(bill, selectedBillId, publicMode) {
  const sponsor = findSenatorById(bill.sponsorSenatorProfileId);
  const committee = hasActiveCommitteeReferral(bill) ? findCommitteeById(bill.assignedCommitteeId) : null;
  return `
    <tr class="${bill.id === selectedBillId ? "selected-row" : ""}">
      <td>${publicMode
        ? `<a class="link-button" href="#/public/legislation/${escapeHtml(bill.id)}">${escapeHtml(bill.billNumber || "Number pending")}</a>`
        : `<button type="button" class="link-button" data-action="select-bill" data-bill-id="${escapeHtml(bill.id)}">${escapeHtml(bill.billNumber || "Number pending")}</button>`}</td>
      <td>${escapeHtml(bill.title)}</td>
      <td>${escapeHtml(sponsor ? `${sponsor.firstName} ${sponsor.lastName}` : "Not recorded")}</td>
      <td>${escapeHtml(bill.session || "No session")}</td>
      <td>${escapeHtml(committee?.name || "Not yet referred")}</td>
      <td><span class="chip ${statusChipClass(bill.status)}">${escapeHtml(bill.status)}</span></td>
      <td>${formatDate(bill.updatedAt)}</td>
    </tr>
  `;
}

export function bindLegislationTrackerEvents(root, context) {
  const form = root.querySelector("[data-form='legislation-filter']");
  if (!form) return;

  const handleUpdate = () => {
    const formData = new FormData(form);
    legislationSearchQuery = formData.get("legislationSearch") || "";
    legislationStatusFilter = formData.get("legislationStatus") || "All";
    legislationCommitteeFilter = formData.get("legislationCommittee") || "All";
    legislationSessionFilter = formData.get("legislationSession") || "All";
    legislationSortBy = formData.get("legislationSort") || "updatedAt-desc";
    context.onBillSelected(context.selectedBillId);
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    handleUpdate();
  });

  form.querySelectorAll("select").forEach(select => {
    select.addEventListener("change", handleUpdate);
  });

  form.querySelector("input[name='legislationSearch']")?.addEventListener("change", handleUpdate);
}

export function statusChipClass(status) {
  if (status === "Accepted for First Reading") return "chip-success";
  if (status === "First Reading Completed") return "chip-success";
  if (status === "Committee Report Submitted") return "chip-success";
  if (status === "Scheduled for Second Reading / Vote") return "chip-info";
  if (status === "Live Vote Open") return "chip-info";
  if (status === "Vote Closed") return "chip-info";
  if (status === "Passed") return "chip-success";
  if (status === "Failed") return "chip-danger";
  if (status === "Other Final Result") return "chip-warning";
  if (status === "Rejected for Revision") return "chip-danger";
  if (status === "Under Chair Review") return "chip-info";
  if (status === "Filed by Pro Tempore") return "chip-info";
  return "chip-warning";
}

export function formatDate(value) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
