import { AGENDA_SECTIONS, findAgendaItemsByMeetingId } from "../../lib/mock/agenda-items.js";
import { bills, findBillById } from "../../lib/mock/bills.js";
import { findCommitteeById } from "../../lib/mock/committees.js";
import { findCommitteeReportByBillId } from "../../lib/mock/committee-reports.js";
import { meetings } from "../../lib/mock/meetings.js";
import { findSenatorByUserId } from "../../lib/mock/senators.js";
import { findVoteSessionsByBillId } from "../../lib/mock/vote-sessions.js";
import { canCurrentUserScheduleFirstReading, canCurrentUserScheduleSecondReadingVote, getReferralCommittees } from "../../lib/workflow.js";
import { formatDate, statusChipClass } from "../legislation/legislation-tracker.js";

export function renderMeetingAgenda({ user }) {
  const meeting = meetings.find((item) => item.status === "Scheduled") || meetings[0];
  const agendaItems = findAgendaItemsByMeetingId(meeting.id);

  return `
    <article class="card" data-testid="meeting-agenda">
      <div class="card-header">
        <div>
          <p class="eyebrow">Meeting Agenda</p>
          <h2 class="card-title">${meeting.title}</h2>
          <p class="card-copy">${formatMeetingDate(meeting)} - ${meeting.location}</p>
        </div>
        <span class="chip ${meeting.agendaPublishedAt ? "chip-success" : "chip-warning"}">
          ${meeting.agendaPublishedAt ? "Agenda Published" : "Draft Agenda"}
        </span>
      </div>

      <dl class="details-grid">
        ${detail("Quorum required", `${meeting.quorumRequired} senators`)}
        ${detail("Present count", meeting.senatorsPresentCount ? `${meeting.senatorsPresentCount} recorded` : "Not recorded")}
      </dl>

      <div class="agenda-sections">
        ${AGENDA_SECTIONS.map((section) => renderAgendaSection(section, agendaItems.filter((item) => item.section === section), meeting.id)).join("")}
      </div>

      <div class="note" style="margin-top: 14px;">
        Milestone 5 opens and closes scheduled vote sessions from the internal live voting panel. Agenda vote totals stay hidden while a vote is open.
      </div>
    </article>
  `;
}

function renderAgendaSection(section, items) {
  const dynamicReportItems = section === "Committee Reports" ? getSubmittedCommitteeReportItems(items) : [];
  const allItems = [...items, ...dynamicReportItems];
  return `
    <section class="agenda-section" data-agenda-section="${section}">
      <h3 class="section-title">${section}</h3>
      ${
        allItems.length
          ? `<div class="directory-list">${allItems.map(renderAgendaItem).join("")}</div>`
          : `<div class="empty-state">No items scheduled.</div>`
      }
    </section>
  `;
}

function renderAgendaItem(item) {
  const bill = item.billId ? findBillById(item.billId) : null;
  const committee = bill ? findCommitteeById(bill.assignedCommitteeId) : null;
  const report = bill ? findCommitteeReportByBillId(bill.id) : null;
  const reportingChair = report ? findSenatorByUserId(report.submittedByUserId) : null;
  const voteShell = bill ? findVoteSessionsByBillId(bill.id).find((session) => session.agendaItemId === item.id) : null;
  return `
    <div class="agenda-item">
      <div>
        <p class="eyebrow">${item.status}</p>
        <h4 class="committee-name">${bill ? bill.title : item.section}</h4>
        ${bill ? `<p class="committee-description">${bill.billNumber} - ${committee?.name || "No committee"}</p>` : ""}
        ${
          item.section === "Committee Reports" && report
            ? `<dl class="details-grid">
                ${detail("Committee", committee?.name || "No committee")}
                ${detail("Report", report.reportTitle)}
                ${detail("Recommendation", report.recommendation)}
                ${detail("Report status", report.status)}
                ${detail("Reporting chair", reportingChair ? `${reportingChair.firstName} ${reportingChair.lastName}` : report.submittedByUserId)}
              </dl>`
            : ""
        }
        ${item.motionText ? `<p class="body-copy"><strong>Motion:</strong> ${item.motionText}</p>` : ""}
        ${item.notes ? `<p class="card-copy">${item.notes}</p>` : ""}
      </div>
      <div class="agenda-meta">
        ${bill ? `<span class="chip ${statusChipClass(bill.status)}">${bill.status}</span>` : ""}
        ${voteShell ? `<span class="chip chip-info">Vote ${voteShell.status}${voteShell.status === "Closed" && voteShell.finalResult ? ` / ${voteShell.finalResult}` : ""}</span>` : ""}
      </div>
    </div>
  `;
}

export function renderMilestone4Controls({ user, selectedBill }) {
  if (!selectedBill) return "";
  const scheduledMeeting = meetings.find((item) => item.status === "Scheduled") || meetings[0];
  const voteShell = findVoteSessionsByBillId(selectedBill.id).at(-1);

  return `
    <section class="admin-panel" data-testid="milestone-4-controls">
      <h3 class="section-title">Meeting Agenda Actions</h3>
      <p class="card-copy">These controls prepare First Reading, committee referral, and Second Reading/vote scheduling.</p>
      <div class="form-actions" style="margin-top: 12px;">
        ${
          canCurrentUserScheduleFirstReading(user, selectedBill)
            ? `<button class="primary-button" type="button" data-action="schedule-first-reading" data-bill-id="${selectedBill.id}" data-meeting-id="${scheduledMeeting.id}">
                Schedule First Reading
              </button>`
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
      ${voteShell ? `<p class="card-copy">Pending vote shell: ${voteShell.id} (${voteShell.status})</p>` : ""}
      <p class="form-message" data-message="milestone-4"></p>
    </section>
  `;
}

function getSubmittedCommitteeReportItems(existingItems) {
  const existingBillIds = new Set(existingItems.map((item) => item.billId).filter(Boolean));
  return billsWithSubmittedReports()
    .filter((bill) => !existingBillIds.has(bill.id))
    .map((bill, index) => ({
      id: `derived-report-${bill.id}`,
      meetingId: bill.secondReadingMeetingId || bill.firstReadingMeetingId,
      billId: bill.id,
      section: "Committee Reports",
      motionText: "",
      orderIndex: existingItems.length + index + 1,
      status: "Submitted",
      notes: "Committee report submitted before Second Reading/vote scheduling.",
      createdAt: bill.updatedAt,
      updatedAt: bill.updatedAt,
    }));
}

function billsWithSubmittedReports() {
  const reportReadyStatuses = [
    "Committee Report Submitted",
    "Scheduled for Second Reading / Vote",
    "Live Vote Open",
    "Vote Closed",
    "Passed",
    "Failed",
    "Other Final Result",
  ];
  return bills.filter((bill) => bill.committeeReportId && reportReadyStatuses.includes(bill.status));
}

function detail(label, value) {
  return `
    <div class="detail">
      <dt>${label}</dt>
      <dd>${value}</dd>
    </div>
  `;
}

function formatMeetingDate(meeting) {
  const value = `${meeting.meetingDate}T${meeting.startTime}:00`;
  return formatDate(value);
}
