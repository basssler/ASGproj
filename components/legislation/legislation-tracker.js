import { findCommitteeById, committees } from "../../lib/mock/committees.js";
import { findSenatorById } from "../../lib/mock/senators.js";
import { getVisibleBillsForUser, BILL_STATUSES, canCurrentUserCreateCommitteeReport } from "../../lib/workflow.js";
import { renderCommitteeReportPage } from "../committees/committee-report-page.js";
import { bills } from "../../lib/mock/bills.js";

// Keep search filters in ESM module scope to preserve search queries between renders
let legislationSearchQuery = "";
let legislationSortBy = "updatedAt-desc";
let legislationStatusFilter = "All";
let legislationCommitteeFilter = "All";

export function renderLegislationTracker({ user, selectedBillId }) {
  // Use a copy to avoid mutating the original mock bills array in-place
  let billsToRender = [...getVisibleBillsForUser(user)];

  // Search filter
  if (legislationSearchQuery) {
    const q = legislationSearchQuery.toLowerCase();
    billsToRender = billsToRender.filter(b => 
      b.title.toLowerCase().includes(q) || 
      b.billNumber.toLowerCase().includes(q)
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

  // Sorting
  if (legislationSortBy === "updatedAt-desc") {
    billsToRender.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  } else if (legislationSortBy === "updatedAt-asc") {
    billsToRender.sort((a, b) => new Date(a.updatedAt) - new Date(b.updatedAt));
  } else if (legislationSortBy === "billNumber-asc") {
    billsToRender.sort((a, b) => a.billNumber.localeCompare(b.billNumber, undefined, { numeric: true }));
  } else if (legislationSortBy === "billNumber-desc") {
    billsToRender.sort((a, b) => b.billNumber.localeCompare(a.billNumber, undefined, { numeric: true }));
  }

  const rowsHtml = billsToRender.map(bill => renderBillRow(bill, selectedBillId)).join("");

  const tableHtml = billsToRender.length ? `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Bill</th>
            <th>Title</th>
            <th>Sponsor</th>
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
          <input class="input" name="legislationSearch" type="search" value="${legislationSearchQuery}" placeholder="Search bill number, title..." />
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
          <span class="field-label">Sort by</span>
          <select class="select" name="legislationSort">
            <option value="updatedAt-desc" ${legislationSortBy === "updatedAt-desc" ? "selected" : ""}>Last Updated (Newest)</option>
            <option value="updatedAt-asc" ${legislationSortBy === "updatedAt-asc" ? "selected" : ""}>Last Updated (Oldest)</option>
            <option value="billNumber-asc" ${legislationSortBy === "billNumber-asc" ? "selected" : ""}>Bill Number (Ascending)</option>
            <option value="billNumber-desc" ${legislationSortBy === "billNumber-desc" ? "selected" : ""}>Bill Number (Descending)</option>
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
          <p class="eyebrow">Legislation Tracker</p>
          <h2 class="card-title">Draft And Review Status</h2>
          <p class="card-copy">
            Milestone 4 tracks filing, Chair review, First Reading, committee reports, and Second Reading scheduling.
          </p>
        </div>
      </div>
      ${tableHtml}
    </article>

    ${pendingReportsHtml.join("")}
  `;
}

function renderBillRow(bill, selectedBillId) {
  const sponsor = findSenatorById(bill.sponsorSenatorProfileId);
  const committee = findCommitteeById(bill.assignedCommitteeId);
  return `
    <tr class="${bill.id === selectedBillId ? "selected-row" : ""}">
      <td><button type="button" class="link-button" data-action="select-bill" data-bill-id="${bill.id}">${bill.billNumber}</button></td>
      <td>${bill.title}</td>
      <td>${sponsor ? `${sponsor.firstName} ${sponsor.lastName}` : "Unknown"}</td>
      <td>${committee?.name || "No committee"}</td>
      <td><span class="chip ${statusChipClass(bill.status)}">${bill.status}</span></td>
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
