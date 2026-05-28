import { findCommitteeById } from "../../lib/mock/committees.js";
import { findSenatorById } from "../../lib/mock/senators.js";
import { getVisibleBillsForUser } from "../../lib/workflow.js";
import { getPublicBillRecords } from "../../lib/public-records.js";
import { statusChipClass } from "../legislation/legislation-tracker.js";

export function renderPublicPortalHome({ user }) {
  const publicBills = getVisibleBillsForUser(user).slice(0, 3);
  const publicRecords = getPublicBillRecords().slice(0, 3);

  return `
    <section class="public-portal-home" data-testid="public-portal-home">
      <div class="public-portal-hero">
        <div>
          <p class="eyebrow">Public Portal</p>
          <h1>Public Governance Dashboard</h1>
          <p>Access public-safe legislation, committee information, meeting context, and published voting records.</p>
        </div>
        <div class="public-seal" aria-hidden="true">
          <span class="material-symbols-outlined">account_balance</span>
        </div>
      </div>
      <div class="public-portal-grid">
        <section class="panel-card">
          <div class="section-heading-row">
            <h2 class="section-title">Active Legislation</h2>
            <a href="#legislation">View all</a>
          </div>
          <div class="mini-list">
            ${
              publicBills.length
                ? publicBills.map(renderPublicBill).join("")
                : `<div class="empty-state">No public-safe legislation is available.</div>`
            }
          </div>
        </section>
        <section class="panel-card">
          <div class="section-heading-row">
            <h2 class="section-title">Published Vote Records</h2>
            <a href="#public-archive">Archive</a>
          </div>
          <div class="mini-list">
            ${
              publicRecords.length
                ? publicRecords.map((record) => `<div><strong>${record.billNumber}</strong><span>${record.finalResult} - ${record.title}</span></div>`).join("")
                : `<div class="empty-state">No public bill records have been published yet.</div>`
            }
          </div>
        </section>
      </div>
    </section>
  `;
}

function renderPublicBill(bill) {
  const sponsor = findSenatorById(bill.sponsorSenatorProfileId);
  const committee = findCommitteeById(bill.assignedCommitteeId);

  return `
    <div>
      <strong>${bill.billNumber}: ${bill.title}</strong>
      <span>${sponsor ? `${sponsor.firstName} ${sponsor.lastName}` : "Unknown sponsor"} - ${committee?.name || "No committee"}</span>
      <span class="chip ${statusChipClass(bill.status)}">${bill.status}</span>
    </div>
  `;
}
