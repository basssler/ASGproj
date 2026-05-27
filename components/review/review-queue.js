import { findRevisionById } from "../../lib/mock/bill-revisions.js";
import { findCommitteeById } from "../../lib/mock/committees.js";
import { findSenatorById } from "../../lib/mock/senators.js";
import {
  canCurrentUserAcceptRejectForFirstReading,
  canCurrentUserFileBill,
  canCurrentUserViewRejectedNotes,
  getBillTimeline,
  getReviewQueueBills,
} from "../../lib/workflow.js";
import { formatDate } from "../legislation/legislation-tracker.js";

export function renderReviewQueue({ user }) {
  const queueBills = getReviewQueueBills();
  const canAct = queueBills.some(
    (bill) => canCurrentUserFileBill(user, bill) || canCurrentUserAcceptRejectForFirstReading(user, bill),
  );

  return `
    <article class="card" data-testid="review-queue">
      <div class="card-header">
        <div>
          <p class="eyebrow">Filing And Chair Review</p>
          <h2 class="card-title">Drafts Awaiting Filing Or Chair Decision</h2>
          <p class="card-copy">Jackson, Pro Tempore files submitted drafts. Luis, Chair of Senate accepts or rejects bills for First Reading.</p>
        </div>
      </div>
      ${
        queueBills.length
          ? `<div class="directory-list">
              ${queueBills.map((bill) => renderQueueItem({ user, bill })).join("")}
            </div>`
          : `<div class="empty-state">No drafts are awaiting filing or Chair review.</div>`
      }
      ${!canAct ? `<p class="card-copy" style="margin-top: 12px;">Filing and Chair review actions are hidden for this current user.</p>` : ""}
    </article>
  `;
}

function renderQueueItem({ user, bill }) {
  const sponsor = findSenatorById(bill.sponsorSenatorProfileId);
  const committee = findCommitteeById(bill.assignedCommitteeId);
  const revision = findRevisionById(bill.currentRevisionId);
  const timeline = getBillTimeline(bill.id);
  const rejectionEvents = timeline.filter((event) => event.toStatus === "Rejected for Revision");

  return `
    <section class="committee-card" data-review-bill-id="${bill.id}">
      <div class="committee-topline">
        <div>
          <h3 class="committee-name">${bill.title}</h3>
          <p class="committee-description">${bill.billNumber} - ${bill.status} - Revision ${revision?.revisionNumber || "?"}</p>
        </div>
        <button type="button" class="link-button" data-action="select-bill" data-bill-id="${bill.id}">View detail</button>
      </div>
      <dl class="details-grid">
        ${detail("Sponsor", sponsor ? `${sponsor.firstName} ${sponsor.lastName}` : "Unknown")}
        ${detail("Committee", committee?.name || "No committee")}
        ${detail("Submitted", revision ? formatDate(revision.createdAt) : "Unknown")}
        ${detail("Notes", revision?.notesToReviewers || "No notes provided.")}
      </dl>
      ${
        rejectionEvents.length && canCurrentUserViewRejectedNotes(user, bill)
          ? `<div class="note" style="margin-top: 12px;">
              <p class="field-label">Prior rejection notes</p>
              ${rejectionEvents.map((event) => `<p>${event.notes}</p>`).join("")}
            </div>`
          : ""
      }
      ${
        canCurrentUserFileBill(user, bill)
          ? `<div class="form-actions" style="margin-top: 12px;">
              <button class="primary-button" type="button" data-action="file-bill" data-bill-id="${bill.id}">
                File Bill
              </button>
            </div>`
          : ""
      }
      ${
        canCurrentUserAcceptRejectForFirstReading(user, bill)
          ? `<div class="form-actions" style="margin-top: 12px;">
              <button class="primary-button" type="button" data-action="accept-bill" data-bill-id="${bill.id}">
                Accept for First Reading
              </button>
            </div>`
          : ""
      }
      ${
        canCurrentUserAcceptRejectForFirstReading(user, bill)
          ? `<section class="admin-panel" data-testid="chair-rejection-panel" data-rejection-panel-bill-id="${bill.id}" style="margin-top: 12px;">
              <h4 class="section-title">Return For Revision</h4>
              <p class="card-copy">Rejection notes are required and will create a status event and audit placeholder.</p>
              <label class="form-field" style="margin-top: 10px;">
                <span class="field-label">Rejection notes</span>
                <textarea class="textarea" data-field="rejection-notes" rows="3" required></textarea>
              </label>
              <div class="form-actions" style="margin-top: 10px;">
                <button class="secondary-button" type="button" data-action="reject-bill" data-bill-id="${bill.id}">
                  Reject / Return for Revision
                </button>
                <p class="form-message" data-message="review-action-${bill.id}"></p>
              </div>
            </section>`
          : ""
      }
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
