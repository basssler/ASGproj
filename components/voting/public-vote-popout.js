import { findVoteSessionsByMeetingId } from "../../lib/mock/vote-sessions.js";
import { getOpenVoteSession, getPublicClosedVotePayload, getPublicOpenVotePayload } from "../../lib/voting.js";
import { formatDate } from "../legislation/legislation-tracker.js";

export function renderPublicVotePopout({ meeting }) {
  const openSession = getOpenVoteSession();
  const latestClosed = meeting
    ? findVoteSessionsByMeetingId(meeting.id)
        .filter((session) => session.status === "Closed")
        .at(-1)
    : null;

  if (openSession) {
    return renderOpenPayload(getPublicOpenVotePayload(openSession.id));
  }
  if (latestClosed) {
    return renderClosedPayload(getPublicClosedVotePayload(latestClosed.id));
  }
  return `
    <article class="card public-popout" data-testid="public-vote-popout" id="public-popout">
      <div class="card-header">
        <div>
          <p class="eyebrow">Public Pop-Out</p>
          <h2 class="card-title">No Live Vote Display</h2>
          <p class="card-copy">A vote has not been opened or closed for display.</p>
        </div>
      </div>
      <div class="empty-state">No vote display is available.</div>
    </article>
  `;
}

function renderOpenPayload(payload) {
  return `
    <article class="card public-popout" data-testid="public-vote-popout" id="public-popout" data-public-vote-status="Open">
      <div class="card-header">
        <div>
          <p class="eyebrow">Public Pop-Out</p>
          <h2 class="card-title">${payload.billTitle}</h2>
          <p class="card-copy">${payload.billId} - ${payload.status}</p>
        </div>
        <span class="chip chip-info">Vote Open</span>
      </div>
      <p class="body-copy"><strong>Motion:</strong> ${payload.motionText}</p>
      <dl class="details-grid">
        ${detail("Quorum required", `${payload.quorumRequired} senators`)}
        ${detail("Votes submitted", `${payload.submittedCount} submitted`)}
        ${detail("Participation", `${payload.participatingCount} participating`)}
        ${detail("Vote status", payload.status)}
        ${detail("Timer", payload.timerSeconds ? `${payload.timerSeconds} seconds` : "No auto-close timer")}
      </dl>
      <div class="note" style="margin-top: 12px;">Vote totals, individual choices, and final result are hidden while voting is open.</div>
    </article>
  `;
}

function renderClosedPayload(payload) {
  return `
    <article class="card public-popout" data-testid="public-vote-popout" id="public-popout" data-public-vote-status="Closed">
      <div class="card-header">
        <div>
          <p class="eyebrow">Public Pop-Out</p>
          <h2 class="card-title">${payload.billTitle}</h2>
          <p class="card-copy">${payload.billId} - Closed ${payload.closedAt ? formatDate(payload.closedAt) : ""}</p>
        </div>
        <span class="chip ${payload.finalResult === "Passed" ? "chip-success" : "chip-danger"}">${payload.finalResult}</span>
      </div>
      <p class="body-copy"><strong>Motion:</strong> ${payload.motionText}</p>
      <dl class="details-grid">
        ${detail("Yes", payload.yesCount)}
        ${detail("No", payload.noCount)}
        ${detail("Abstain", payload.abstainCount)}
        ${detail("Present", payload.presentCount)}
        ${detail("Quorum", payload.quorumMet ? "Met" : "Not met")}
        ${detail("Participation", `${payload.participatingCount} submitted / ${payload.quorumRequired} required`)}
      </dl>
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

function detail(label, value) {
  return `
    <div class="detail">
      <dt>${label}</dt>
      <dd>${value}</dd>
    </div>
  `;
}
