import { findCommitteeById } from "../../lib/mock/committees.js";
import { findVoteSessionsByMeetingId } from "../../lib/mock/vote-sessions.js";
import { canCurrentUserViewInternalVoteControls, getSubmittedVoteCount, getVoteSessionContext } from "../../lib/voting.js";
import { statusChipClass } from "../legislation/legislation-tracker.js";
import { escapeHtml } from "../../lib/html.js";

export function renderLiveVotingControlPanel({ user, meeting }) {
  const sessions = meeting ? findVoteSessionsByMeetingId(meeting.id) : [];
  const canOperate = canCurrentUserViewInternalVoteControls(user);

  return `
    <article class="card" id="live-voting" data-testid="live-voting-control-panel">
      <div class="card-header">
        <div>
          <p class="eyebrow">Chair of Senate Controls</p>
          <h1 class="card-title">Live Voting Control Panel</h1>
          <p class="card-copy">${meeting ? escapeHtml(`${meeting.title} · ${meeting.meetingDate}`) : "No meeting selected."}</p>
        </div>
        <span class="chip ${canOperate ? "chip-success" : "chip-warning"}">${canOperate ? "Operator" : "View Only"}</span>
      </div>
      ${
        sessions.length
          ? `<div class="directory-list">${sessions.map((session) => renderSession({ session, canOperate })).join("")}</div>`
          : `<div class="empty-state">No scheduled vote sessions are ready for this meeting.</div>`
      }
      <p class="form-message" data-message="live-vote-control" role="status" aria-live="polite" style="margin-top: 12px;"></p>
    </article>
  `;
}

function renderSession({ session, canOperate }) {
  const context = getVoteSessionContext(session.id);
  const committee = context?.bill ? findCommitteeById(context.bill.assignedCommitteeId) : null;
  return `
    <section class="committee-card" data-vote-session-id="${escapeHtml(session.id)}">
      <div class="committee-topline">
        <div>
          <h3 class="committee-name">${escapeHtml(context?.bill?.title || session.billId)}</h3>
          <p class="committee-description">${escapeHtml(context?.bill?.billNumber || session.billId)} · ${escapeHtml(committee?.name || "No committee")}</p>
        </div>
        <span class="chip ${statusChipClass(context?.bill?.status || session.status)}">Vote ${session.status}</span>
      </div>
      <p class="body-copy"><strong>Motion:</strong> ${escapeHtml(session.motionText)}</p>
      <dl class="details-grid">
        ${detail("Bill revision", context?.revision ? `Revision ${context.revision.revisionNumber}` : session.billRevisionId)}
        ${detail("Committee report", context?.report ? context.report.reportTitle : "Missing report")}
        ${detail("Quorum required", `${context?.quorum.quorumRequired || session.quorumRequired} senators`)}
        ${detail("Submitted count", `${getSubmittedVoteCount(session.id)} submitted`)}
        ${detail("Timer", session.timerSeconds ? `${session.timerSeconds} seconds` : "No auto-close timer")}
        ${detail("Vote status", session.status)}
        ${detail("Voting method", session.voteMethod || "Electronic roll call")}
      </dl>
      <div class="form-actions" style="margin-top: 12px;">
        ${
          canOperate && session.status === "Pending"
            ? `<button class="primary-button" type="button" data-action="open-vote" data-vote-session-id="${session.id}">Open Vote</button>`
            : ""
        }
        ${
          canOperate && session.status === "Open"
            ? `<button class="secondary-button" type="button" data-action="close-vote" data-vote-session-id="${escapeHtml(session.id)}" data-confirm="Close this vote and lock all submitted ballots?">Close Vote</button>`
            : ""
        }
      </div>
      ${
        session.status === "Open"
          ? `<div class="note" style="margin-top: 12px;">Totals are hidden while the vote is open. Operators can monitor submitted count and quorum only.</div>`
          : ""
      }
      ${
        session.status === "Closed"
          ? `<dl class="details-grid" style="margin-top: 12px;">
              ${detail("Final result", session.finalResult || "Not calculated")}
              ${detail("Yes / No", `${session.yesCount} / ${session.noCount}`)}
              ${detail("Abstain / Present", `${session.abstainCount} / ${session.presentCount}`)}
              ${detail("Quorum met", session.quorumMet ? "Yes" : "No")}
            </dl>`
          : ""
      }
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
