import { AGENDA_SECTIONS, findAgendaItemsByMeetingId } from "../../lib/mock/agenda-items.js";
import { findBillById } from "../../lib/mock/bills.js";
import { findCommitteeById } from "../../lib/mock/committees.js";
import { findCommitteeReportByBillId } from "../../lib/mock/committee-reports.js";
import { meetings } from "../../lib/mock/meetings.js";
import { findSenatorByUserId } from "../../lib/mock/senators.js";
import { findVoteSessionsByBillId } from "../../lib/mock/vote-sessions.js";
import { canCurrentUserScheduleFirstReading, canCurrentUserScheduleSecondReadingVote, getReferralCommittees, hasActiveCommitteeReferral } from "../../lib/workflow.js";
import { escapeHtml } from "../../lib/html.js";
import { formatDate, statusChipClass } from "../legislation/legislation-tracker.js";

export function renderMeetingAgenda({ user, meetingId }) {
  const meeting = meetingId ? (meetings.find((m) => m.id === meetingId) || meetings[0]) : (meetings.find((item) => item.status === "Scheduled") || meetings[0]);
  const agendaItems = findAgendaItemsByMeetingId(meeting.id);

  return `
    <article class="card agenda-card" id="meetings" data-testid="meeting-agenda">
      <div class="agenda-hero">
        <div>
          <div class="status-row">
            <span class="chip chip-info">Regular Senate Meeting</span>
            <span class="chip ${meeting.agendaPublishedAt ? "chip-success" : "chip-warning"}">
              ${meeting.agendaPublishedAt ? "Agenda Published" : "Draft Agenda"}
            </span>
          </div>
          <h1 class="card-title">${escapeHtml(meeting.title)}</h1>
          <p class="card-copy">${formatMeetingDate(meeting)} · ${escapeHtml(meeting.location)}</p>
        </div>
        <dl class="agenda-stats">
          ${detail("Quorum required", `${meeting.quorumRequired} senators`)}
          ${detail("Present count", meeting.senatorsPresentCount ? `${meeting.senatorsPresentCount} recorded` : "Not recorded")}
        </dl>
      </div>
      <div class="agenda-layout">
        <div class="agenda-main">
          ${AGENDA_SECTIONS.map((section) => renderAgendaSection(section, agendaItems.filter((item) => item.section === section), meeting.id)).join("")}
        </div>
        <aside class="agenda-sidebar">
          <section class="admin-panel compact-session-controls">
            <h3 class="section-title icon-title">
              <span class="material-symbols-outlined" aria-hidden="true">admin_panel_settings</span>
              Session Controls
            </h3>
            <p class="card-copy">Roll call, timers, and live vote operation are managed on the Voting Control panel.</p>
            <div style="margin-top: 10px;">
              <a href="#/voting/control" class="primary-button compact-link">
                Go to Voting Control
              </a>
            </div>
          </section>
          <section class="note agenda-publication-note">
            <h3 class="section-title">Publication Record</h3>
            <dl class="details-grid">
              ${detail("Preliminary agenda", meeting.preliminaryAgendaDistributedAt ? formatDate(meeting.preliminaryAgendaDistributedAt) : "Not recorded")}
              ${detail("Official agenda", meeting.agendaPublishedAt ? formatDate(meeting.agendaPublishedAt) : "Not published")}
              ${detail("Order changes", "Two-thirds vote after publication")}
            </dl>
            <p class="card-copy">Live vote totals and individual choices remain hidden from the public display until the vote closes.</p>
          </section>
        </aside>
      </div>
    </article>
  `;
}

function renderAgendaSection(section, items) {
  return `
    <section class="agenda-section" data-agenda-section="${escapeHtml(section)}">
      <h3 class="section-title icon-title">
        <span class="material-symbols-outlined" aria-hidden="true">${agendaIcon(section)}</span>
        ${escapeHtml(section)}
      </h3>
      ${
        items.length
          ? `<div class="directory-list">${items.map(renderAgendaItem).join("")}</div>`
          : `<div class="empty-state">No items scheduled.</div>`
      }
    </section>
  `;
}

function renderAgendaItem(item) {
  const bill = item.billId ? findBillById(item.billId) : null;
  const committee = bill && hasActiveCommitteeReferral(bill) ? findCommitteeById(bill.assignedCommitteeId) : null;
  const report = bill ? findCommitteeReportByBillId(bill.id) : null;
  const reportingChair = report ? findSenatorByUserId(report.submittedByUserId) : null;
  const voteShell = bill ? findVoteSessionsByBillId(bill.id).find((session) => session.agendaItemId === item.id) : null;
  return `
    <div class="agenda-item ${item.itemKind === "Second Reading / Vote" ? "scheduled-vote-item" : ""}">
      <div>
        <div class="status-row"><span class="eyebrow">${escapeHtml(item.status)}</span>${item.itemKind ? `<span class="chip chip-info">${escapeHtml(item.itemKind)}</span>` : ""}</div>
        <h4 class="committee-name">${escapeHtml(bill ? bill.title : item.section)}</h4>
        ${bill ? `<p class="committee-description">${escapeHtml(bill.billNumber || "Number pending")} · ${escapeHtml(committee?.name || "Not yet referred")}</p>` : ""}
        ${
          ["Committee Report", "Second Reading / Vote"].includes(item.itemKind) && report
            ? `<dl class="details-grid">
                ${detail("Committee", committee?.name || "No committee")}
                ${detail("Report", report.reportTitle)}
                ${detail("Recommendation", report.recommendation)}
                ${detail("Report status", report.status)}
                ${detail("Reporting chair", reportingChair ? `${reportingChair.firstName} ${reportingChair.lastName}` : report.submittedByUserId)}
              </dl>`
            : ""
        }
        ${item.motionText ? `<p class="body-copy"><strong>Motion:</strong> ${escapeHtml(item.motionText)}</p>` : ""}
        ${item.notes ? `<p class="card-copy">${escapeHtml(item.notes)}</p>` : ""}
      </div>
      <div class="agenda-meta">
        ${bill ? `<span class="chip ${statusChipClass(bill.status)}">${bill.status}</span>` : ""}
        ${voteShell ? `<span class="chip chip-info">Vote ${voteShell.status}${voteShell.status === "Closed" && voteShell.finalResult ? ` / ${voteShell.finalResult}` : ""}</span>` : ""}
      </div>
    </div>
  `;
}

function agendaIcon(section) {
  const icons = {
    "Call to Order": "gavel",
    "Pledge of Allegiance": "flag",
    "Moment of Silence": "timer",
    "Roll Call": "groups",
    "Approval of Minutes": "fact_check",
    "Officer Reports": "record_voice_over",
    "Special Reports and Presentations": "co_present",
    Announcements: "campaign",
    "Nominations, Elections, and Appointments": "how_to_reg",
    "Public Comment": "forum",
    "Old Business": "history",
    "New Business": "new_releases",
    Adjournment: "meeting_room",
  };
  return icons[section] || "event_note";
}

export function renderLegislativeAgendaControls({ user, selectedBill }) {
  if (!selectedBill) return "";
  const scheduledMeeting = meetings.find((item) => item.status === "Scheduled") || meetings[0];
  const voteShell = findVoteSessionsByBillId(selectedBill.id).at(-1);

  return `
    <section class="admin-panel" data-testid="legislative-agenda-controls">
      <h3 class="section-title">Meeting Agenda Actions</h3>
      <p class="card-copy">These controls prepare First Reading, committee referral, and Second Reading/vote scheduling.</p>
      <div class="form-actions" style="margin-top: 12px;">
        ${
          canCurrentUserScheduleFirstReading(user, selectedBill)
            ? `<form class="form-grid" data-form="schedule-first-reading" data-bill-id="${selectedBill.id}">
                <label class="form-field">
                  <span class="field-label">First Reading meeting/date</span>
                  <select class="input" name="meetingId" required>
                    ${meetings
                      .map((meeting) => `<option value="${meeting.id}" ${meeting.id === scheduledMeeting.id ? "selected" : ""}>${meeting.meetingDate} at ${meeting.startTime} - ${meeting.title}</option>`)
                      .join("")}
                  </select>
                </label>
                <div class="form-actions">
                  <button class="primary-button" type="submit">Schedule First Reading</button>
                </div>
              </form>`
            : ""
        }
        ${
          selectedBill.status === "Scheduled for First Reading"
            ? `<button class="primary-button" type="button" data-action="complete-first-reading" data-bill-id="${selectedBill.id}">
                Mark First Reading Completed
              </button>`
            : ""
        }
      </div>
      ${
        selectedBill.status === "First Reading Completed"
          ? `<form class="form-grid" data-form="refer-committee" data-bill-id="${selectedBill.id}" style="margin-top: 14px;">
              <label class="form-field">
                <span class="field-label">Referral committee</span>
                <select class="input" name="committeeId" required>
                  ${getReferralCommittees()
                    .map(
                      (committee) =>
                        `<option value="${committee.id}" ${committee.id === selectedBill.assignedCommitteeId ? "selected" : ""}>${committee.name}</option>`,
                    )
                    .join("")}
                </select>
              </label>
              <div class="form-actions">
                <button class="primary-button" type="submit">Refer To Committee</button>
                <p class="form-message" data-message="milestone-4"></p>
              </div>
            </form>`
          : ""
      }
      ${
        canCurrentUserScheduleSecondReadingVote(user, selectedBill)
          ? `<form class="form-grid" data-form="schedule-second-reading" data-bill-id="${selectedBill.id}" style="margin-top: 14px;">
              <input type="hidden" name="meetingId" value="${scheduledMeeting.id}" />
              <input type="hidden" name="billRevisionId" value="${selectedBill.currentRevisionId}" />
              <input type="hidden" name="committeeReportId" value="${selectedBill.committeeReportId || ""}" />
              <label class="form-field form-field-wide">
                <span class="field-label">Motion text</span>
                <textarea class="textarea" name="motionText" rows="3" required>Motion to pass ${selectedBill.title}.</textarea>
              </label>
              <div class="form-actions">
                <button class="primary-button" type="submit">Schedule Second Reading / Vote</button>
              </div>
            </form>`
          : ""
      }
      ${voteShell ? `<p class="card-copy">Vote session: ${escapeHtml(voteShell.id)} (${escapeHtml(voteShell.status)})</p>` : ""}
      <p class="form-message" data-message="milestone-4"></p>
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

function formatMeetingDate(meeting) {
  const value = `${meeting.meetingDate}T${meeting.startTime}:00`;
  return formatDate(value);
}
