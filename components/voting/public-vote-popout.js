import { findVoteSessionsByMeetingId, voteSessions } from "../../lib/mock/vote-sessions.js";
import { getPublicClosedVotePayload, getPublicOpenVotePayload } from "../../lib/voting.js";
import { formatDate } from "../legislation/legislation-tracker.js";

export function renderPublicVotePopout({ meeting }) {
  const openSessions = voteSessions.filter((session) => session.status === "Open");
  const closedSessions = meeting
    ? findVoteSessionsByMeetingId(meeting.id).filter((session) => session.status === "Closed")
    : [];

  if (openSessions.length > 0) {
    const openHtmls = openSessions
      .map(session => {
        const payload = getPublicOpenVotePayload(session.id);
        return payload ? renderOpenPayload(payload) : "";
      })
      .filter(Boolean);
    if (openHtmls.length > 0) {
      return `
        <div class="public-popout-container" style="display: grid; gap: 16px;">
          ${openHtmls.join("")}
        </div>
      `;
    }
  }

  if (closedSessions.length > 0) {
    const closedHtmls = closedSessions
      .map(session => {
        const payload = getPublicClosedVotePayload(session.id);
        return payload ? renderClosedPayload(payload) : "";
      })
      .filter(Boolean);
    if (closedHtmls.length > 0) {
      return `
        <div class="public-popout-container" style="display: grid; gap: 16px;">
          ${closedHtmls.join("")}
        </div>
      `;
    }
  }

  return `
    <article class="card public-popout projection-card" data-testid="public-vote-popout" id="public-popout">
      <div class="projection-header">
        <span class="material-symbols-outlined" aria-hidden="true">account_balance</span>
        <div>
          <p class="eyebrow">ASG Senate</p>
          <h2 class="card-title">Public Vote Display</h2>
        </div>
      </div>
      <div class="projection-empty">
        <span class="material-symbols-outlined" aria-hidden="true">how_to_vote</span>
        <h3>No Live Vote Display</h3>
        <p>A vote has not been opened or closed for display.</p>
      </div>
    </article>
  `;
}

function renderOpenPayload(payload) {
  const progress = payload.participatingCount
    ? Math.min(100, Math.round((payload.submittedCount / payload.participatingCount) * 100))
    : 0;
  return `
    <article class="card public-popout projection-card" data-testid="public-vote-popout" id="public-popout-${payload.voteSessionId}" data-public-vote-status="Open">
      <div class="projection-header">
        <span class="material-symbols-outlined" aria-hidden="true">account_balance</span>
        <div>
          <p class="eyebrow">ASG Senate Live Voting Portal</p>
          <h2 class="card-title">Public Vote Display</h2>
        </div>
        <span class="live-sync"><span></span>Live Sync Active</span>
      </div>
      <div class="projection-body">
        <p class="projection-bill-id">${payload.billId}</p>
        <h3>${payload.billTitle}</h3>
        <p class="projection-motion">${payload.motionText}</p>
        <span class="projection-status">Vote Open</span>
        <section class="projection-count-card">
          <p class="eyebrow">Votes submitted</p>
          <div class="projection-count"><strong>${payload.submittedCount}</strong><span>/ ${payload.participatingCount}</span></div>
          <div class="progress-track"><div style="width: ${progress}%;"></div></div>
          <div class="projection-quorum">
            <span class="material-symbols-outlined" aria-hidden="true">check_circle</span>
            Quorum requirement: ${payload.quorumRequired}
          </div>
        </section>
        <div class="note">Vote totals, individual choices, and final result are hidden while voting is open.</div>
      </div>
    </article>
  `;
}

function renderClosedPayload(payload) {
  return `
    <article class="card public-popout projection-card" data-testid="public-vote-popout" id="public-popout-${payload.voteSessionId}" data-public-vote-status="Closed">
      <div class="projection-header">
        <span class="material-symbols-outlined" aria-hidden="true">account_balance</span>
        <div>
          <p class="eyebrow">ASG Senate Vote Record</p>
          <h2 class="card-title">Public Vote Display</h2>
        </div>
        <span class="chip ${payload.finalResult === "Passed" ? "chip-success" : "chip-danger"}">${payload.finalResult}</span>
      </div>
      <div class="projection-body">
        <p class="projection-bill-id">${payload.billId}</p>
        <h3>${payload.billTitle}</h3>
        <p class="projection-motion">${payload.motionText}</p>
        <div class="result-grid">
          ${resultTile("Yes", payload.yesCount, "primary")}
          ${resultTile("No", payload.noCount, "")}
          ${resultTile("Abstain", payload.abstainCount, "muted")}
          ${resultTile("Present", payload.presentCount, "muted")}
        </div>
        <dl class="visually-hidden">
          ${detail("Yes", payload.yesCount)}
          ${detail("No", payload.noCount)}
          ${detail("Abstain", payload.abstainCount)}
          ${detail("Present", payload.presentCount)}
        </dl>
        <dl class="details-grid">
          ${detail("Quorum", payload.quorumMet ? "Met" : "Not met")}
          ${detail("Participation", `${payload.participatingCount} submitted / ${payload.quorumRequired} required`)}
          ${detail("Closed", payload.closedAt ? formatDate(payload.closedAt) : "Not recorded")}
        </dl>
      </div>
      <section style="margin-top: 12px;">
        <h3 class="section-title">Public Roll-Call Record</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Senator</th>
                <th>Constituency</th>
                <th>Committee</th>
                <th>Vote</th>
                <th>Submitted</th>
              </tr>
            </thead>
            <tbody>
              ${payload.rollCall
                .map(
                  (record) => `
                    <tr>
                      <td>${record.displayName}</td>
                      <td>${record.constituency}</td>
                      <td>${record.committee}</td>
                      <td>${record.choice}</td>
                      <td>${formatDate(record.submittedAt)}</td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </article>
  `;
}

function resultTile(label, value, tone) {
  return `
    <div class="result-tile ${tone}">
      <span>${label}</span>
      <strong>${value}</strong>
    </div>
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
