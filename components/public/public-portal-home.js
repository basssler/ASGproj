import { findCommitteeById } from "../../lib/mock/committees.js";
import { findSenatorById } from "../../lib/mock/senators.js";
import { getVisibleBillsForUser, hasActiveCommitteeReferral } from "../../lib/workflow.js";
import { getPublicBillRecords } from "../../lib/public-records.js";
import { escapeHtml } from "../../lib/html.js";
import { statusChipClass } from "../legislation/legislation-tracker.js";

export function renderPublicPortalHome({ user }) {
  const publicBills = getVisibleBillsForUser(user).slice(0, 3);
  const publicRecords = getPublicBillRecords().slice(0, 3);

  return `
    <section class="public-portal-home" data-testid="public-portal-home">
      <div class="public-portal-hero">
        <div>
          <p class="eyebrow">Public Portal</p>
          <h1>ASG Senate Public Record</h1>
          <p>Follow accepted legislation from First Reading through final action, view public vote status, and search published roll-call records.</p>
        </div>
        <div class="public-seal" aria-hidden="true">
          <span class="material-symbols-outlined">account_balance</span>
        </div>
      </div>
      <div class="public-portal-grid">
        <section class="panel-card">
          <div class="section-heading-row">
            <h2 class="section-title">Active Legislation</h2>
            <a href="#/public/legislation">View all legislation</a>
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
            <a href="#/public/archive">Search records</a>
          </div>
          <div class="mini-list">
            ${
              publicRecords.length
                ? publicRecords.map((record) => `<div><a class="mini-list-link" href="#/public/bills/${escapeHtml(record.billId)}"><strong>${escapeHtml(record.billNumber)}</strong><span>${escapeHtml(record.finalResult)} · ${escapeHtml(record.title)}</span></a></div>`).join("")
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
  const committee = hasActiveCommitteeReferral(bill) ? findCommitteeById(bill.assignedCommitteeId) : null;

  return `
    <div>
      <a class="mini-list-link" href="#/public/legislation/${escapeHtml(bill.id)}">
        <strong>${escapeHtml(bill.billNumber || "Number pending")}: ${escapeHtml(bill.title)}</strong>
        <span>${escapeHtml(sponsor ? `${sponsor.firstName} ${sponsor.lastName}` : "Sponsor not recorded")} · ${escapeHtml(committee?.name || "Not yet referred")}</span>
      </a>
      <span class="chip ${statusChipClass(bill.status)}">${escapeHtml(bill.status)}</span>
    </div>
  `;
}
