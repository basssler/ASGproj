import { findRevisionById } from "../../lib/mock/bill-revisions.js";
import { findCommitteeById } from "../../lib/mock/committees.js";
import { findSenatorById } from "../../lib/mock/senators.js";
import { canCurrentUserReviewBill, canCurrentUserViewRejectedNotes, getBillTimeline, getReviewQueueBills } from "../../lib/workflow.js";
import { formatDate } from "../legislation/legislation-tracker.js";

export function renderReviewQueue({ user }) {
  const queueBills = getReviewQueueBills();
  const canReviewAny = queueBills.some((bill) => canCurrentUserReviewBill(user, bill));

  return `
    <article class="card" data-testid="review-queue">
      <div class="card-header">
        <div>
          <p class="eyebrow">Luis/Jackson Review Queue</p>
          <h2 class="card-title">Drafts Under Chair/Pro Tempore Review</h2>
          <p class="card-copy">Only Luis, Chair of Senate, or Jackson, Pro Tempore can accept or reject drafts in this milestone.</p>
        </div>
      </div>
      ${
        queueBills.length
          ? `<div class="directory-list">
              ${queueBills.map((bill) => renderQueueItem({ user, bill })).join("")}
            </div>`
          : `<div class="empty-state">No drafts are awaiting Luis/Jackson review.</div>`
      }
      ${
        !canReviewAny
          ? `<p class="card-copy" style="margin-top: 12px;">Review actions are hidden for this current user.</p>`
          : ""
      }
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
          <p class="committee-description">${bill.billNumber} - Revision ${revision?.revisionNumber || "?"}</p>
        </div>
        <button type="button" class="link-button" data-action="select-bill" data-bill-id="${bill.id}">View detail</button>
      </div>
      <dl class="details-grid">
        ${detail("Sponsor", sponsor ? `${sponsor.firstName} ${sponsor.lastName}` : "Unknown")}
        ${detail("Committee", committee?.name || "No committee")}
        ${detail("Submitted", revision ? formatDate(revision.createdAt) : "Unknown")}
        ${detail("Notes to reviewers", revision?.notesToReviewers || "No notes provided.")}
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
        canCurrentUserReviewBill(user, bill)
          ? `<div class="form-actions" style="margin-top: 12px;">
              <button class="primary-button" type="button" data-action="accept-bill" data-bill-id="${bill.id}">
                Accept for First Reading
              </button>
              <button class="secondary-button" type="button" data-action="select-bill" data-bill-id="${bill.id}">
                Open rejection panel
              </button>
            </div>`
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
