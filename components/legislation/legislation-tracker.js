import { findCommitteeById } from "../../lib/mock/committees.js";
import { findSenatorById } from "../../lib/mock/senators.js";
import { getVisibleBillsForUser } from "../../lib/workflow.js";

export function renderLegislationTracker({ user, selectedBillId }) {
  const visibleBills = getVisibleBillsForUser(user);

  return `
    <article class="card" data-testid="legislation-tracker">
      <div class="card-header">
        <div>
          <p class="eyebrow">Legislation Tracker</p>
          <h2 class="card-title">Draft And Review Status</h2>
          <p class="card-copy">
            Milestone 3 tracks private draft review, committee reports, and First Reading status.
          </p>
        </div>
      </div>
      ${
        visibleBills.length
          ? `<div class="table-wrap">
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
                  ${visibleBills.map((bill) => renderBillRow(bill, selectedBillId)).join("")}
                </tbody>
              </table>
            </div>`
          : `<div class="empty-state">No public-safe legislation is available for this user.</div>`
      }
    </article>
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

export function statusChipClass(status) {
  if (status === "Accepted for First Reading") return "chip-success";
  if (status === "First Reading Completed") return "chip-success";
  if (status === "Rejected for Revision") return "chip-danger";
  if (status === "Under Chair/Pro Tempore Review") return "chip-info";
  return "chip-warning";
}

export function formatDate(value) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
