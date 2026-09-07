import { findCommitteeById } from "../../lib/mock/committees.js";
import { COMMITTEE_RECOMMENDATIONS, findCommitteeReportByBillId } from "../../lib/mock/committee-reports.js";
import { meetings, findMeetingById } from "../../lib/mock/meetings.js";
import { findSenatorById, findSenatorByUserId } from "../../lib/mock/senators.js";
import { escapeHtml } from "../../lib/html.js";
import { canCurrentUserCreateCommitteeReport } from "../../lib/workflow.js";
import { formatDate } from "../legislation/legislation-tracker.js";

export function renderCommitteeReportPage({ user, bill }) {
  if (!bill) {
    return `<article class="card" data-testid="committee-report-page"><h2 class="card-title">Committee Report</h2><div class="empty-state">Select legislation to view its committee report.</div></article>`;
  }

  const committee = findCommitteeById(bill.assignedCommitteeId);
  const chair = committee?.chairSenatorProfileId ? findSenatorById(committee.chairSenatorProfileId) : null;
  const report = findCommitteeReportByBillId(bill.id);
  const canSubmit = canCurrentUserCreateCommitteeReport(user, bill);

  return `
    <article class="card" data-testid="committee-report-page">
      <div class="card-header">
        <div>
          <p class="eyebrow">Committee Record</p>
          <h2 class="card-title">${escapeHtml(bill.title)}</h2>
          <p class="card-copy">${escapeHtml(bill.billNumber || "Number pending")} · ${escapeHtml(committee?.name || "No committee referred")}</p>
        </div>
      </div>

      <div class="note">
        A written committee report must be submitted before Second Reading. A Hold must identify the reason, required action, and meeting by which the committee will report again.
      </div>

      <dl class="details-grid" style="margin-top: 14px;">
        ${detail("Referred committee", committee?.name || "No committee")}
        ${detail("Committee chair", chair ? `${chair.firstName} ${chair.lastName}` : "No chair on file")}
      </dl>

      ${report ? renderReportSummary(report) : `<div class="empty-state" style="margin-top: 14px;">No committee report has been recorded.</div>`}
      ${canSubmit ? renderReportForm(bill, report?.status === "held") : ""}
    </article>
  `;
}

export function renderReportSummary(report) {
  const submitter = findSenatorByUserId(report.submittedByUserId);
  const meeting = report.meetingId ? findMeetingById(report.meetingId) : null;
  const reportByMeeting = report.reportByMeetingId ? findMeetingById(report.reportByMeetingId) : null;
  const held = report.status === "held";
  return `
    <section class="report-panel" data-testid="committee-report-section">
      <div class="card-header">
        <div>
          <h3 class="section-title">${escapeHtml(report.reportTitle)}</h3>
          <p class="card-copy">Recommendation: ${escapeHtml(report.recommendation)}</p>
        </div>
        <span class="chip ${held ? "chip-warning" : "chip-success"}">${held ? "More time requested" : "Submitted"}</span>
      </div>
      <p class="body-copy">${escapeHtml(report.reportText)}</p>
      <dl class="details-grid">
        ${detail("Committee meeting", meeting ? `${meeting.meetingDate} at ${meeting.startTime}` : "Not recorded")}
        ${detail("Committee vote", `${report.committeeYesCount || 0} Yes / ${report.committeeNoCount || 0} No / ${report.committeeAbstainCount || 0} Abstain`)}
        ${detail("Rationale", report.rationale || "Not recorded")}
        ${detail("Recommendation vote", report.recommendationWasUnanimous ? "Unanimous" : "Not unanimous")}
        ${detail("Majority report", report.majorityReport || "Not recorded")}
        ${!report.recommendationWasUnanimous ? detail("Minority report", report.minorityReport || "Not recorded") : ""}
        ${detail("Amendments", report.amendmentsSummary || "No amendments recommended")}
        ${held ? detail("Reason for Hold", report.holdReason || "Not recorded") : ""}
        ${held ? detail("Required action", report.requiredAction || "Not recorded") : ""}
        ${held ? detail("Report again by", reportByMeeting?.title || "Not recorded") : ""}
        ${detail("Submitted by", submitter ? `${submitter.firstName} ${submitter.lastName}` : "Authorized committee chair")}
        ${detail("Submitted date", report.submittedAt ? formatDate(report.submittedAt) : "Not submitted")}
        ${detail("Delivered before Second Reading", report.deliveredBeforeSecondReadingAt ? formatDate(report.deliveredBeforeSecondReadingAt) : held ? "Pending final report" : "Not delivered")}
      </dl>
    </section>
  `;
}

function renderReportForm(bill, isFollowUp) {
  const defaultMeeting = meetings.find((meeting) => meeting.status === "Scheduled") || meetings[0];
  return `
    <form class="form-grid" data-form="committee-report" data-bill-id="${escapeHtml(bill.id)}" style="margin-top: 18px;">
      <div class="form-field-wide form-section-heading">
        <p class="eyebrow">${isFollowUp ? "Final Report Required" : "Committee Report"}</p>
        <h3 class="section-title">${isFollowUp ? "Submit the committee’s follow-up report" : "Record the committee’s recommendation"}</h3>
      </div>
      <label class="form-field">
        <span class="field-label">Related Senate meeting</span>
        <select class="input" name="meetingId">
          <option value="">Not tied to a Senate meeting</option>
          ${meetingOptions(defaultMeeting?.id)}
        </select>
      </label>
      <label class="form-field">
        <span class="field-label">Report title</span>
        <input class="input" name="reportTitle" type="text" maxlength="180" value="${escapeHtml(bill.title)} Committee Report" />
      </label>
      <label class="form-field">
        <span class="field-label">Recommendation <span aria-hidden="true">*</span></span>
        <select class="input" name="recommendation" data-field="recommendation" required>
          ${COMMITTEE_RECOMMENDATIONS.map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join("")}
        </select>
        <span class="field-help">“Do Not Pass” still proceeds to Senate consideration. “Hold” keeps the report pending.</span>
      </label>
      <label class="form-field">
        <span class="field-label">Was the recommendation unanimous?</span>
        <select class="input" name="recommendationWasUnanimous" required>
          <option value="true">Yes</option>
          <option value="false">No</option>
        </select>
      </label>
      <label class="form-field"><span class="field-label">Yes votes</span><input class="input" name="committeeYesCount" type="number" min="0" step="1" value="0" required /></label>
      <label class="form-field"><span class="field-label">No votes</span><input class="input" name="committeeNoCount" type="number" min="0" step="1" value="0" required /></label>
      <label class="form-field"><span class="field-label">Abstain votes</span><input class="input" name="committeeAbstainCount" type="number" min="0" step="1" value="0" required /></label>
      <label class="form-field form-field-wide">
        <span class="field-label">Consideration summary <span aria-hidden="true">*</span></span>
        <textarea class="textarea" name="reportText" rows="4" maxlength="1600" required></textarea>
      </label>
      <label class="form-field form-field-wide">
        <span class="field-label">Rationale <span aria-hidden="true">*</span></span>
        <textarea class="textarea" name="rationale" rows="3" maxlength="1200" required></textarea>
      </label>
      <label class="form-field form-field-wide">
        <span class="field-label">Majority report <span aria-hidden="true">*</span></span>
        <textarea class="textarea" name="majorityReport" rows="3" maxlength="1600" required></textarea>
      </label>
      <label class="form-field form-field-wide">
        <span class="field-label">Minority report</span>
        <textarea class="textarea" name="minorityReport" rows="3" maxlength="1600"></textarea>
        <span class="field-help">Required when the recommendation is not unanimous.</span>
      </label>
      <label class="form-field form-field-wide">
        <span class="field-label">Proposed amendments</span>
        <textarea class="textarea" name="amendmentsSummary" rows="3" maxlength="1200" placeholder="Enter proposed amendments or state that none are recommended."></textarea>
      </label>
      <fieldset class="hold-fields form-field-wide" data-hold-fields hidden>
        <legend>Hold requirements</legend>
        <label class="form-field"><span class="field-label">Reason for Hold</span><textarea class="textarea" name="holdReason" rows="3" maxlength="800"></textarea></label>
        <label class="form-field"><span class="field-label">Required action</span><textarea class="textarea" name="requiredAction" rows="3" maxlength="800"></textarea></label>
        <label class="form-field"><span class="field-label">Report again by meeting</span><select class="input" name="reportByMeetingId"><option value="">Select a meeting</option>${meetingOptions(defaultMeeting?.id)}</select></label>
      </fieldset>
      <div class="form-actions form-field-wide">
        <button class="primary-button" type="submit">Record Committee Report</button>
        <p class="form-message" data-message="committee-report" role="status" aria-live="polite"></p>
      </div>
    </form>
  `;
}

function meetingOptions(selectedId) {
  return meetings
    .map((meeting) => `<option value="${escapeHtml(meeting.id)}" ${meeting.id === selectedId ? "selected" : ""}>${escapeHtml(`${meeting.meetingDate} at ${meeting.startTime} · ${meeting.title}`)}</option>`)
    .join("");
}

function detail(label, value) {
  return `<div class="detail"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`;
}
