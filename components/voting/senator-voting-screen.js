import { findSenatorByUserId } from "../../lib/mock/senators.js";
import {
  getCurrentVoteForSenator,
  getSubmittedVoteCount,
  getVoteSessionContext,
  getVoteSessionsByStatus,
  getVotingBlockedReason,
} from "../../lib/voting.js";
import { escapeHtml } from "../../lib/html.js";

export function renderSenatorVotingScreen({ user }) {
  const groupedSessions = getVoteSessionsByStatus();
  const sessions = [
    ...groupedSessions.open,
    ...groupedSessions.pending,
    ...groupedSessions.closed,
  ];

  return `
    <article class="card internal-voting-card" data-testid="senator-voting-screen">
      <div class="card-header">
        <div>
          <p class="eyebrow">Senator Voting</p>
          <h1 class="card-title">Vote Sessions</h1>
          <p class="card-copy">Each ballot is tied to the signed-in Senator. The Chair of Senate may vote only to break or cause a tie, except by secret ballot.</p>
        </div>
      </div>
      ${
        sessions.length
          ? `<div class="directory-list">
              ${renderSessionGroup("Open vote sessions", groupedSessions.open, user)}
              ${renderSessionGroup("Pending vote sessions", groupedSessions.pending, user)}
              ${renderSessionGroup("Closed vote sessions", groupedSessions.closed, user)}
            </div>`
          : `<div class="empty-state">No vote sessions are currently scheduled.</div>`
      }
      <p class="form-message" data-message="senator-vote" style="margin-top: 12px;"></p>
    </article>
  `;
}

function renderSessionGroup(title, sessions, user) {
  return `
    <section class="vote-session-group" data-vote-session-group="${title}">
      <h3 class="section-title">${title}</h3>
      ${
        sessions.length
          ? `<div class="directory-list">${sessions.map((session) => renderVoteSessionCard({ session, user })).join("")}</div>`
          : `<div class="empty-state">No ${title.toLowerCase()}.</div>`
      }
    </section>
  `;
}

function renderVoteSessionCard({ session, user }) {
  const context = getVoteSessionContext(session.id);
  const senatorProfile = findSenatorByUserId(user.id);
  const blockedReason = getVotingBlockedReason(user, session);
  const canVote = blockedReason === null;
  const currentVote = senatorProfile ? getCurrentVoteForSenator(session.id, senatorProfile.id) : null;

  return `
    <section class="committee-card" data-testid="senator-vote-session-card" data-vote-session-id="${escapeHtml(session.id)}" data-vote-session-status="${escapeHtml(session.status)}">
      <div class="committee-topline">
        <div>
          <h4 class="committee-name">${escapeHtml(context?.bill?.title || session.billId)}</h4>
          <p class="committee-description">${escapeHtml(context?.bill?.billNumber || session.billId)} · ${escapeHtml(context?.report?.recommendation || "No recommendation")}</p>
        </div>
        <span class="chip ${session.status === "Open" ? "chip-info" : session.status === "Closed" ? "chip-success" : "chip-warning"}">${session.status}</span>
      </div>
      <p class="body-copy"><strong>Motion:</strong> ${escapeHtml(session.motionText)}</p>
      <dl class="details-grid">
        ${detail("Bill revision", context?.revision ? `Revision ${context.revision.revisionNumber}` : session.billRevisionId)}
        ${detail("Quorum", `${context?.quorum.participatingCount || 0} submitted / ${context?.quorum.quorumRequired || session.quorumRequired} required`)}
        ${detail("Timer", session.timerSeconds ? `${session.timerSeconds} seconds` : "No auto-close timer")}
        ${detail("Submitted count", `${getSubmittedVoteCount(session.id)} submitted`)}
        ${detail("Your vote", currentVote ? currentVote.choice : "Not submitted")}
        ${detail("Voting status", canVote ? "Active eligible senator" : blockedReason)}
      </dl>
      <div class="vote-action-grid" style="margin-top: 12px;">
        ${["Yes", "No", "Abstain", "Present"]
          .map(
            (choice) =>
              `<button class="vote-choice ${choice.toLowerCase()}" type="button" data-action="cast-vote" data-vote-session-id="${session.id}" data-choice="${choice}" ${canVote ? "" : "disabled"}>
                <span class="material-symbols-outlined" aria-hidden="true">${choiceIcon(choice)}</span>
                <strong>${choice}</strong>
              </button>`,
          )
          .join("")}
      </div>
      ${
        canVote
          ? `<p class="card-copy" style="margin-top: 12px;">You may change your selection while the vote remains open. The final choice is locked when the Chair closes the vote.</p>`
          : `<div class="note" style="margin-top: 12px;">${escapeHtml(blockedReason)}</div>`
      }
    </section>
  `;
}

function choiceIcon(choice) {
  if (choice === "Yes") return "thumb_up";
  if (choice === "No") return "thumb_down";
  if (choice === "Abstain") return "do_not_disturb";
  return "front_hand";
}

function detail(label, value) {
  return `
    <div class="detail">
      <dt>${escapeHtml(label)}</dt>
      <dd>${escapeHtml(value)}</dd>
    </div>
  `;
}
