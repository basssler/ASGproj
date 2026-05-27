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
            Milestone 4 tracks filing, Chair review, First Reading, committee reports, and Second Reading scheduling.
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
