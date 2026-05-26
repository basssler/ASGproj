import { findAuditLogsByEntity } from "../../lib/mock/audit-logs.js";
import { findRevisionById, findRevisionsByBillId } from "../../lib/mock/bill-revisions.js";
import { findBillById } from "../../lib/mock/bills.js";
import { findCommitteeById } from "../../lib/mock/committees.js";
import { findSenatorById } from "../../lib/mock/senators.js";
import { renderReportSummary } from "../committees/committee-report-page.js";
import {
  canCurrentUserCompleteFirstReading,
  canCurrentUserResubmitBill,
  canCurrentUserReviewBill,
  canCurrentUserViewRejectedNotes,
  getBillTimeline,
  getCommitteeReportForBill,
} from "../../lib/workflow.js";
import { formatDate, statusChipClass } from "./legislation-tracker.js";

export function renderBillDetail({ user, selectedBillId }) {
  const bill = findBillById(selectedBillId);

  if (!bill) {
    return `
      <article class="card" data-testid="bill-detail">
        <h2 class="card-title">Bill Detail</h2>
        <div class="empty-state">Select a bill from the tracker or submit a new draft.</div>
      </article>
    `;
  }

  if (user.role === "Public Viewer" && bill.status === "Rejected for Revision") {
    return `
      <article class="card" data-testid="bill-detail">
        <h2 class="card-title">Bill Detail</h2>
        <div class="empty-state">This draft is not public.</div>
      </article>
    `;
  }

  const sponsor = findSenatorById(bill.sponsorSenatorProfileId);
  const committee = findCommitteeById(bill.assignedCommitteeId);
  const currentRevision = findRevisionById(bill.currentRevisionId);
  const revisions = findRevisionsByBillId(bill.id);
  const timeline = getBillTimeline(bill.id);
  const auditLogs = findAuditLogsByEntity("Bill", bill.id);
  const committeeReport = getCommitteeReportForBill(bill.id);
  const canViewRejectedNotes = canCurrentUserViewRejectedNotes(user, bill);
  const rejectionEvents = timeline.filter((event) => event.toStatus === "Rejected for Revision");

  return `
    <article class="card" data-testid="bill-detail" data-bill-id="${bill.id}">
      <div class="card-header">
        <div>
          <p class="eyebrow">Bill Detail</p>
          <h2 class="card-title">${bill.title}</h2>
          <p class="card-copy">${bill.billNumber} - ${bill.billType}</p>
        </div>
        <span class="chip ${statusChipClass(bill.status)}">${bill.status}</span>
      </div>

      <dl class="details-grid">
        ${detail("Sponsor", sponsor ? `${sponsor.firstName} ${sponsor.lastName}` : "Unknown")}
        ${detail("Committee", committee?.name || "No committee")}
        ${detail("Current revision", currentRevision ? `Revision ${currentRevision.revisionNumber}` : "No revision")}
        ${detail("Last updated", formatDate(bill.updatedAt))}
      </dl>

      <hr class="divider" />

      <section>
        <h3 class="section-title">Current Revision Summary</h3>
        <p class="body-copy">${currentRevision?.plainEnglishSummary || "No summary provided."}</p>
        ${detailBlock("Draft document", currentRevision?.documentUrl || "No document placeholder")}
        ${
          user.role !== "Public Viewer"
            ? detailBlock("Notes to Luis/Jackson", currentRevision?.notesToReviewers || "No notes provided.")
            : ""
        }
      </section>

      ${
        rejectionEvents.length && canViewRejectedNotes
          ? `<section class="note" data-testid="rejection-notes">
              <h3 class="section-title">Private Rejection Notes</h3>
              ${rejectionEvents.map((event) => `<p>${event.notes}</p>`).join("")}
            </section>`
          : ""
      }

      ${
        canCurrentUserReviewBill(user, bill)
          ? renderReviewControls(bill)
          : ""
      }

      ${
        canCurrentUserResubmitBill(user, bill)
          ? renderResubmissionForm(bill)
          : ""
      }

      <hr class="divider" />

      <section data-testid="bill-detail-report-section">
        <h3 class="section-title">Committee Report</h3>
        ${
          committeeReport
            ? renderReportSummary(committeeReport)
            : `<div class="empty-state">No committee report has been attached yet.</div>`
        }
        ${
          bill.status === "Accepted for First Reading" && canCurrentUserCompleteFirstReading(user, bill)
            ? `<div class="admin-panel" style="margin-top: 14px;" data-testid="bill-detail-first-reading-controls">
                <h3 class="section-title">First Reading Completion</h3>
                <p class="card-copy">First Reading cannot be completed unless a committee report exists.</p>
                <div class="form-actions">
                  <button class="primary-button" type="button" data-action="complete-first-reading" data-bill-id="${bill.id}" ${committeeReport ? "" : "disabled"}>
                    Complete First Reading
                  </button>
                  <p class="form-message" data-message="first-reading"></p>
                </div>
              </div>`
            : ""
        }
      </section>

      <hr class="divider" />

      <section>
        <h3 class="section-title">Timeline</h3>
        <ol class="timeline">
          ${timeline
            .map(
              (event) => `
                <li>
                  <strong>${event.toStatus}</strong>
                  <span>${event.reason}</span>
                  <small>${formatDate(event.createdAt)}</small>
                </li>
              `,
            )
            .join("")}
        </ol>
      </section>

      <section>
        <h3 class="section-title">Revisions</h3>
        <ul class="plain-list">
          ${revisions
            .map(
              (revision) => `
                <li>Revision ${revision.revisionNumber}: ${revision.changeSummary}</li>
              `,
            )
            .join("")}
        </ul>
      </section>

      ${
        user.role !== "Public Viewer"
          ? `<section>
              <h3 class="section-title">Audit Placeholders</h3>
              ${
                auditLogs.length
                  ? `<ul class="plain-list">${auditLogs.map((entry) => `<li>${entry.actionType}: ${entry.reason}</li>`).join("")}</ul>`
                  : `<div class="empty-state">No review audit placeholder exists yet.</div>`
              }
            </section>`
          : ""
      }
    </article>
  `;
}

function renderReviewControls(bill) {
  return `
    <section class="admin-panel" data-testid="review-controls">
      <h3 class="section-title">Luis/Jackson Review Controls</h3>
      <div class="form-actions">
        <button class="primary-button" type="button" data-action="accept-bill" data-bill-id="${bill.id}">
          Accept for First Reading
        </button>
      </div>
      <label class="form-field" style="margin-top: 12px;">
        <span class="field-label">Rejection notes</span>
        <textarea class="textarea" data-field="rejection-notes" rows="3"></textarea>
      </label>
      <div class="form-actions">
        <button class="secondary-button" type="button" data-action="reject-bill" data-bill-id="${bill.id}">
          Reject for Revision
        </button>
        <p class="form-message" data-message="review-action"></p>
      </div>
    </section>
  `;
}

function renderResubmissionForm(bill) {
  return `
    <section class="admin-panel" data-testid="resubmission-controls">
      <h3 class="section-title">Resubmit Revised Draft</h3>
      <form class="form-grid" data-form="bill-resubmission" data-bill-id="${bill.id}">
        <label class="form-field form-field-wide">
          <span class="field-label">Updated plain-English summary</span>
          <textarea class="textarea" name="plainEnglishSummary" rows="3" required></textarea>
        </label>
        <label class="form-field">
          <span class="field-label">Revised document placeholder</span>
          <input class="input" name="documentUrl" type="text" placeholder="Revised draft placeholder or URL" />
        </label>
        <label class="form-field">
          <span class="field-label">Change summary</span>
          <input class="input" name="changeSummary" type="text" required />
        </label>
        <label class="form-field form-field-wide">
          <span class="field-label">Response notes to Luis/Jackson</span>
          <textarea class="textarea" name="notesToReviewers" rows="3"></textarea>
        </label>
        <div class="form-actions">
          <button class="primary-button" type="submit">Resubmit Draft</button>
          <p class="form-message" data-message="resubmission"></p>
        </div>
      </form>
    </section>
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

function detailBlock(label, value) {
  return `
    <div class="detail-block">
      <p class="field-label">${label}</p>
      <p>${value}</p>
    </div>
  `;
}
