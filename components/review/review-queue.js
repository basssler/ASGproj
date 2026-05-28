import { findRevisionById } from "../../lib/mock/bill-revisions.js";
import { findCommitteeById } from "../../lib/mock/committees.js";
import { findSenatorById } from "../../lib/mock/senators.js";
import { bills } from "../../lib/mock/bills.js";
import { meetings } from "../../lib/mock/meetings.js";
import { findVoteSessionsByBillId } from "../../lib/mock/vote-sessions.js";
import { canPublishPublicRecord } from "../../lib/public-records.js";
import {
  canCurrentUserAcceptRejectForFirstReading,
  canCurrentUserFileBill,
  canCurrentUserViewRejectedNotes,
  canCurrentUserScheduleSecondReadingVote,
  getBillTimeline,
  getReviewQueueBills,
} from "../../lib/workflow.js";
import { formatDate } from "../legislation/legislation-tracker.js";

export function renderReviewQueue({ user }) {
  const standardQueue = getReviewQueueBills();
  const reportSubmittedBills = bills.filter((b) => b.status === "Committee Report Submitted");
  const publishableBills = bills.filter((b) => {
    const voteSession = findVoteSessionsByBillId(b.id).at(-1);
    return voteSession && canPublishPublicRecord(user, b, voteSession);
  });

  const queueBills = [
    ...standardQueue,
    ...reportSubmittedBills,
    ...publishableBills,
  ];

  const canAct = queueBills.some(
    (bill) => {
      const voteSession = findVoteSessionsByBillId(bill.id).at(-1);
      return canCurrentUserFileBill(user, bill) ||
        canCurrentUserAcceptRejectForFirstReading(user, bill) ||
        canCurrentUserScheduleSecondReadingVote(user, bill) ||
        (voteSession && canPublishPublicRecord(user, bill, voteSession));
    }
  );

  return `
    <article class="card" id="review-queue" data-testid="review-queue">
      <div class="card-header">
        <div>
          <p class="eyebrow">Filing And Chair Review</p>
          <h2 class="card-title">Drafts Awaiting Filing Or Chair Decision</h2>
          <p class="card-copy">Jackson, Pro Tempore files drafts. Luis, Chair of Senate accepts bills for First Reading and schedules Second Reading / Votes.</p>
        </div>
      </div>
      ${
        queueBills.length
          ? `<div class="directory-list">
              ${queueBills.map((bill) => renderQueueItem({ user, bill })).join("")}
            </div>`
          : `<div class="empty-state">No drafts are awaiting filing, Chair review, or scheduling.</div>`
      }
      ${!canAct ? `<p class="card-copy" style="margin-top: 12px;">Filing, Chair review, scheduling, and publication actions are hidden for this current user.</p>` : ""}
    </article>
  `;
}

function renderQueueItem({ user, bill }) {
  const sponsor = findSenatorById(bill.sponsorSenatorProfileId);
  const committee = findCommitteeById(bill.assignedCommitteeId);
  const revision = findRevisionById(bill.currentRevisionId);
  const timeline = getBillTimeline(bill.id);
  const rejectionEvents = timeline.filter((event) => event.toStatus === "Rejected for Revision");
  const scheduledMeeting = meetings.find((item) => item.status === "Scheduled") || meetings[0];
  const latestVoteSession = findVoteSessionsByBillId(bill.id).at(-1);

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
      ${
        canCurrentUserScheduleSecondReadingVote(user, bill)
          ? `<form class="form-grid" data-form="schedule-second-reading" data-bill-id="${bill.id}" style="margin-top: 14px;">
              <input type="hidden" name="meetingId" value="${scheduledMeeting.id}" />
              <input type="hidden" name="billRevisionId" value="${bill.currentRevisionId}" />
              <input type="hidden" name="committeeReportId" value="${bill.committeeReportId || ""}" />
              <label class="form-field form-field-wide">
                <span class="field-label">Motion text</span>
                <textarea class="textarea" name="motionText" rows="3" required>Motion to pass ${bill.title}.</textarea>
              </label>
              <div class="form-actions" style="margin-top: 10px;">
                <button class="primary-button" type="submit">Schedule Second Reading / Vote</button>
                <p class="form-message" data-message="milestone-4"></p>
              </div>
            </form>`
          : ""
      }
      ${
        latestVoteSession && canPublishPublicRecord(user, bill, latestVoteSession)
          ? `<div class="form-actions" style="margin-top: 12px; display: flex; flex-direction: column; gap: 8px;">
              <p class="card-copy" style="margin: 0;">Vote closed with result: <strong>${bill.finalResult || latestVoteSession.finalResult}</strong>.</p>
              <button class="primary-button" type="button" data-action="publish-public-record" data-bill-id="${bill.id}" data-vote-session-id="${latestVoteSession.id}">
                Publish to Public Record
              </button>
              <p class="form-message" data-message="public-record-publish"></p>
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
