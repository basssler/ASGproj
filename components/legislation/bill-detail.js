import { findAuditLogsByEntity } from "../../lib/mock/audit-logs.js";
import { findRevisionById, findRevisionsByBillId } from "../../lib/mock/bill-revisions.js";
import { findBillById } from "../../lib/mock/bills.js";
import { findCommitteeById } from "../../lib/mock/committees.js";
import { findMeetingById } from "../../lib/mock/meetings.js";
import { findSenatorById } from "../../lib/mock/senators.js";
import { findVoteSessionsByBillId } from "../../lib/mock/vote-sessions.js";
import { canPublishPublicRecord, getPublicBillRecordByBillId } from "../../lib/public-records.js";
import { escapeHtml, safeHref } from "../../lib/html.js";
import { renderReportSummary } from "../committees/committee-report-page.js";
import {
  canCurrentUserCompleteFirstReading,
  canCurrentUserResubmitBill,
  canCurrentUserAcceptRejectForFirstReading,
  canCurrentUserViewRejectedNotes,
  getBillTimeline,
  getCommitteeReportForBill,
  getVisibleBillsForUser,
  hasActiveCommitteeReferral,
} from "../../lib/workflow.js";
import { formatDate, statusChipClass } from "./legislation-tracker.js";

export function renderBillDetail({ user, selectedBillId }) {
  const bill = findBillById(selectedBillId);

  if (!bill) {
    return `
      <article class="card" data-testid="bill-detail">
        <h1 class="card-title">Bill Detail</h1>
        <div class="empty-state">Select a bill from the tracker or submit a new draft.</div>
      </article>
    `;
  }

  if (user.role === "Public Viewer" && !getVisibleBillsForUser(user).some((visibleBill) => visibleBill.id === bill.id)) {
    return `
      <article class="card" data-testid="bill-detail">
        <h1 class="card-title">Bill Detail</h1>
        <div class="empty-state">This draft is not public.</div>
      </article>
    `;
  }

  const sponsor = findSenatorById(bill.sponsorSenatorProfileId);
  const committee = hasActiveCommitteeReferral(bill) ? findCommitteeById(bill.assignedCommitteeId) : null;
  const firstReadingMeeting = bill.firstReadingMeetingId ? findMeetingById(bill.firstReadingMeetingId) : null;
  const currentRevision = findRevisionById(bill.currentRevisionId);
  const revisions = findRevisionsByBillId(bill.id);
  const timeline = getBillTimeline(bill.id);
  const auditLogs = findAuditLogsByEntity("Bill", bill.id);
  const committeeReport = getCommitteeReportForBill(bill.id);
  const voteSession = findVoteSessionsByBillId(bill.id).at(-1);
  const publicRecord = getPublicBillRecordByBillId(bill.id);
  const canViewRejectedNotes = canCurrentUserViewRejectedNotes(user, bill);
  const rejectionEvents = timeline.filter((event) => event.toStatus === "Rejected for Revision");

  return `
    <article class="card bill-detail-card" data-testid="bill-detail" data-bill-id="${escapeHtml(bill.id)}">
      <div class="bill-detail-hero">
        <div class="breadcrumb-row">
          <span>Legislation</span>
          <span class="material-symbols-outlined" aria-hidden="true">chevron_right</span>
          <strong>${escapeHtml(bill.billNumber || "Number pending")}</strong>
        </div>
        <div class="bill-detail-title-row">
          <div>
            <p class="eyebrow">${escapeHtml(bill.billType)} Detail</p>
            <h1 class="bill-detail-title">${escapeHtml(bill.billNumber || "Number pending")}: ${escapeHtml(bill.title)}</h1>
            <p class="bill-detail-subtitle">${escapeHtml(currentRevision?.plainEnglishSummary || "No summary provided.")}</p>
          </div>
          <span class="chip ${statusChipClass(bill.status)}">${bill.status}</span>
        </div>
      <dl class="bill-meta-grid">
          ${iconDetail("edit", "Senator author", (bill.authorNames || []).join(", ") || "Not recorded")}
          ${iconDetail("person", "Senator sponsor", sponsor ? `${sponsor.firstName} ${sponsor.lastName}` : "Not recorded")}
          ${iconDetail("calendar_month", "Session", bill.session || "No session")}
          ${iconDetail("groups", "Committee", committee?.name || "No committee")}
          ${iconDetail("description", "Current revision", currentRevision ? `Revision ${currentRevision.revisionNumber}` : "No revision")}
          ${iconDetail("event", "First Reading", firstReadingMeeting ? `${firstReadingMeeting.meetingDate} at ${firstReadingMeeting.startTime}` : "Not scheduled")}
          ${iconDetail("calendar_today", "Last updated", formatDate(bill.updatedAt))}
        </dl>
      </div>

      <nav class="detail-tabs" aria-label="Bill detail sections">
        <a href="#bill-overview">Overview</a>
        <a href="#bill-document">Draft Document</a>
        <a href="#bill-report">Committee Report</a>
        <a href="#bill-timeline">Timeline</a>
        <a href="#bill-vote">Vote Record</a>
      </nav>

      <hr class="divider" />

      <div class="bill-detail-grid" id="bill-overview">
        <div class="bill-detail-main">
          <section class="panel-card">
            <h3 class="section-title icon-title"><span class="material-symbols-outlined" aria-hidden="true">article</span>Current Revision Summary</h3>
            <p class="body-copy">${escapeHtml(currentRevision?.plainEnglishSummary || "No summary provided.")}</p>
            <div id="bill-document">
              ${documentBlock(currentRevision?.documentUrl)}
            </div>
            ${
              user.role !== "Public Viewer"
                ? detailBlock("Notes to Chair Pro Tempore and Chair of Senate", currentRevision?.notesToReviewers || "No notes provided.")
                : ""
            }
          </section>

          ${
            rejectionEvents.length && canViewRejectedNotes
              ? `<section class="note" data-testid="rejection-notes">
                  <h3 class="section-title">Private Rejection Notes</h3>
                  ${rejectionEvents.map((event) => `<p>${escapeHtml(event.notes)}</p>`).join("")}
                </section>`
              : ""
          }

          ${
            canCurrentUserAcceptRejectForFirstReading(user, bill)
              ? renderReviewControls(bill)
              : ""
          }

          ${
            canCurrentUserResubmitBill(user, bill)
              ? renderResubmissionForm(bill)
              : ""
          }

          <section class="panel-card" data-testid="bill-detail-report-section" id="bill-report">
            <h3 class="section-title icon-title"><span class="material-symbols-outlined" aria-hidden="true">fact_check</span>Committee Report</h3>
            ${
              committeeReport
                ? renderReportSummary(committeeReport)
                : `<div class="empty-state">No committee report has been attached yet.</div>`
            }
            ${
              canCurrentUserCompleteFirstReading(user, bill)
                ? `<div class="admin-panel" style="margin-top: 14px;" data-testid="bill-detail-first-reading-controls">
                    <h3 class="section-title">First Reading Completion</h3>
                    <p class="card-copy">First Reading may be completed after the bill is scheduled and read. A committee report is not required until before Second Reading/vote scheduling.</p>
                    <div class="form-actions">
                      <button class="primary-button" type="button" data-action="complete-first-reading" data-bill-id="${bill.id}">
                        Complete First Reading
                      </button>
                      <p class="form-message" data-message="first-reading"></p>
                    </div>
                  </div>`
                : ""
            }
          </section>

          <section class="panel-card" data-testid="bill-detail-timeline-section" id="bill-timeline">
            <h3 class="section-title">Legislative Timeline</h3>
            <ol class="visual-timeline">
              ${timeline
                .map(
                  (event, index) => `
                    <li class="${index === timeline.length - 1 ? "current" : ""}">
                      <span class="timeline-dot" aria-hidden="true"></span>
                      <strong>${escapeHtml(event.toStatus)}</strong>
                      <span>${escapeHtml(event.reason)}</span>
                      <small>${formatDate(event.createdAt)}</small>
                    </li>
                  `,
                )
                .join("")}
            </ol>
          </section>

          <section class="panel-card" data-testid="bill-detail-vote-section" id="bill-vote">
            <h3 class="section-title icon-title"><span class="material-symbols-outlined" aria-hidden="true">how_to_vote</span>Vote Session</h3>
            ${voteSession ? renderVoteSummary(voteSession) : `<div class="empty-state">No vote session has been scheduled yet.</div>`}
            ${renderPublicRecordPublishPanel({ user, bill, voteSession, publicRecord })}
          </section>
        </div>
      </div>

      <section>
        <h3 class="section-title">Revisions</h3>
        <ul class="plain-list">
          ${revisions
            .map(
              (revision) => `
                <li>Revision ${revision.revisionNumber}: ${escapeHtml(revision.changeSummary)}</li>
              `,
            )
            .join("")}
        </ul>
      </section>

      ${
        user.role !== "Public Viewer"
          ? `<section>
              <h3 class="section-title">Audit History</h3>
              ${
                auditLogs.length
                  ? `<ul class="plain-list">${auditLogs.map((entry) => `<li>${escapeHtml(entry.actionType)}: ${escapeHtml(entry.reason)}</li>`).join("")}</ul>`
                  : `<div class="empty-state">No audit entries exist for this legislation.</div>`
              }
            </section>`
          : ""
      }
    </article>
  `;
}

function renderPublicRecordPublishPanel({ user, bill, voteSession, publicRecord }) {
  if (publicRecord) {
    return `
      <div class="public-safe" style="margin-top: 12px;" data-testid="public-record-published-note">
        Public record published on ${formatDate(publicRecord.publishedAt)}.
      </div>
    `;
  }

  if (!voteSession || voteSession.status !== "Closed" || !["Passed", "Failed", "Other Final Result"].includes(bill.status)) {
    return "";
  }

  const canPublish = canPublishPublicRecord(user, bill, voteSession);
  return `
    <div class="admin-panel" style="margin-top: 12px;" data-testid="public-record-publish-panel">
      <h3 class="section-title">Ready to Publish Public Record</h3>
      <p class="card-copy">Publishing creates the public bill record and a permanent audit entry. The record is locked after publication unless an audited correction is recorded.</p>
      <div class="form-actions" style="margin-top: 12px;">
        <button class="primary-button" type="button" data-action="publish-public-record" data-bill-id="${bill.id}" data-vote-session-id="${voteSession.id}" ${canPublish ? "" : "disabled"}>
          Publish Public Record
        </button>
        <p class="form-message" data-message="public-record-publish"></p>
      </div>
    </div>
  `;
}

function renderVoteSummary(voteSession) {
  if (voteSession.status === "Open") {
    return `
      <div class="report-panel">
        <div class="card-header">
          <div>
            <h4 class="section-title">Vote ${voteSession.status}</h4>
            <p class="card-copy">${escapeHtml(voteSession.motionText)}</p>
          </div>
          <span class="chip chip-info">Totals Hidden</span>
        </div>
        <dl class="details-grid">
          ${detail("Quorum required", `${voteSession.quorumRequired} senators`)}
          ${detail("Timer", voteSession.timerSeconds ? `${voteSession.timerSeconds} seconds` : "No auto-close timer")}
        </dl>
      </div>
    `;
  }

  if (voteSession.status === "Closed") {
    return `
      <div class="report-panel">
        <div class="card-header">
          <div>
            <h4 class="section-title">Vote Closed</h4>
            <p class="card-copy">${escapeHtml(voteSession.motionText)}</p>
          </div>
          <span class="chip ${voteSession.finalResult === "Passed" ? "chip-success" : "chip-danger"}">${voteSession.finalResult || "Result Pending"}</span>
        </div>
        <dl class="details-grid">
          ${detail("Yes", voteSession.yesCount)}
          ${detail("No", voteSession.noCount)}
          ${detail("Abstain", voteSession.abstainCount)}
          ${detail("Present", voteSession.presentCount)}
          ${detail("Quorum met", voteSession.quorumMet ? "Yes" : "No")}
          ${detail("Closed", voteSession.closedAt ? formatDate(voteSession.closedAt) : "Not closed")}
        </dl>
      </div>
    `;
  }

  return `
    <div class="report-panel">
      <div class="card-header">
        <div>
          <h4 class="section-title">Vote Pending</h4>
          <p class="card-copy">${escapeHtml(voteSession.motionText)}</p>
        </div>
        <span class="chip chip-warning">Pending</span>
      </div>
      <dl class="details-grid">
        ${detail("Vote session", voteSession.id)}
        ${detail("Quorum required", `${voteSession.quorumRequired} senators`)}
      </dl>
    </div>
  `;
}

function renderReviewControls(bill) {
  return `
    <section class="admin-panel" data-testid="review-controls">
      <h3 class="section-title">Chair Review Controls</h3>
      <p class="card-copy">The Chair of Senate may accept the draft, return it for revision with notes, or defer a decision. A number is assigned only when the draft is accepted.</p>
      <div class="form-actions">
        <button class="primary-button" type="button" data-action="accept-bill" data-bill-id="${escapeHtml(bill.id)}">
          Accept for First Reading
        </button>
      </div>
      <label class="form-field" style="margin-top: 12px;">
        <span class="field-label">Return notes</span>
        <textarea class="textarea" data-field="rejection-notes" rows="3"></textarea>
      </label>
      <div class="form-actions">
        <button class="secondary-button" type="button" data-action="reject-bill" data-bill-id="${escapeHtml(bill.id)}">
          Return for Revision
        </button>
      </div>
      <label class="form-field" style="margin-top: 12px;">
        <span class="field-label">Deferral reason</span>
        <textarea class="textarea" data-field="defer-reason" rows="2"></textarea>
      </label>
      <div class="form-actions"><button class="text-button" type="button" data-action="defer-bill" data-bill-id="${escapeHtml(bill.id)}">Defer Chair decision</button></div>
      <p class="form-message" data-message="review-action" role="status" aria-live="polite"></p>
    </section>
  `;
}

function renderResubmissionForm(bill) {
  return `
    <section class="admin-panel" data-testid="resubmission-controls">
      <h3 class="section-title">Resubmit Revised Draft</h3>
      <form class="form-grid" data-form="bill-resubmission" data-bill-id="${escapeHtml(bill.id)}">
        <label class="form-field form-field-wide">
          <span class="field-label">Updated plain-English summary</span>
          <textarea class="textarea" name="plainEnglishSummary" rows="3" required></textarea>
        </label>
        <label class="form-field">
          <span class="field-label">Revised document link</span>
          <input class="input" name="documentUrl" type="url" placeholder="https://…" required />
        </label>
        <label class="form-field">
          <span class="field-label">Change summary</span>
          <input class="input" name="changeSummary" type="text" required />
        </label>
        <label class="form-field form-field-wide">
          <span class="field-label">Response notes to Pro Tempore and Chair</span>
          <textarea class="textarea" name="notesToReviewers" rows="3"></textarea>
        </label>
        <label class="check-field form-field-wide"><input name="citationsConfirmed" type="checkbox" required /><span>I confirm the revised draft retains numbered lines and includes required citations and supporting materials.</span></label>
        <div class="form-actions form-field-wide">
          <button class="primary-button" type="submit">Resubmit Draft</button>
          <p class="form-message" data-message="resubmission" role="status" aria-live="polite"></p>
        </div>
      </form>
    </section>
  `;
}

function detail(label, value) {
  return `
    <div class="detail">
      <dt>${escapeHtml(label)}</dt>
      <dd>${escapeHtml(value)}</dd>
    </div>
  `;
}

function iconDetail(icon, label, value) {
  return `
    <div class="icon-detail">
      <span class="material-symbols-outlined" aria-hidden="true">${icon}</span>
      <div>
        <dt>${escapeHtml(label)}</dt>
        <dd>${escapeHtml(value)}</dd>
      </div>
    </div>
  `;
}

function detailBlock(label, value) {
  return `
    <div class="detail-block">
      <p class="field-label">${escapeHtml(label)}</p>
      <p>${escapeHtml(value)}</p>
    </div>
  `;
}

function documentBlock(documentUrl) {
  if (!documentUrl) return detailBlock("Draft document", "No document link provided");
  const href = safeHref(documentUrl);
  if (href === "#") return detailBlock("Draft document", documentUrl);
  return `<div class="detail-block"><p class="field-label">Draft document</p><p><a class="link-button" href="${href}" target="_blank" rel="noopener noreferrer">Open current reading copy</a></p></div>`;
}
