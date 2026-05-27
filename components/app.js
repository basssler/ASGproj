import { renderCommitteeDirectory } from "./committees/committee-directory.js";
import { renderCommitteeReportPage } from "./committees/committee-report-page.js";
import { renderAppLayout } from "./layout/app-layout.js";
import { renderBillDetail } from "./legislation/bill-detail.js";
import { renderBillSubmission } from "./legislation/bill-submission.js";
import { renderLegislationTracker } from "./legislation/legislation-tracker.js";
import { renderMeetingAgenda, renderMilestone4Controls } from "./meetings/meeting-agenda.js";
import { renderSenatorOnboarding } from "./onboarding/senator-onboarding.js";
import { renderPermissionPanel } from "./permissions/permission-panel.js";
import { renderPublicBillArchive } from "./public/public-bill-archive.js";
import { renderPublicBillDetail } from "./public/public-bill-detail.js";
import { renderReviewQueue } from "./review/review-queue.js";
import { renderLiveVotingControlPanel } from "./voting/live-voting-control-panel.js";
import { renderPublicVotePopout } from "./voting/public-vote-popout.js";
import { renderSenatorVotingScreen } from "./voting/senator-voting-screen.js";
import { users, findUserById } from "../lib/mock/users.js";
import { findSenatorByUserId } from "../lib/mock/senators.js";
import { findMembershipBySenatorId } from "../lib/mock/committee-memberships.js";
import { findBillById } from "../lib/mock/bills.js";
import { meetings } from "../lib/mock/meetings.js";
import { canSeeAdminControls, isPublicViewer } from "../lib/permissions.js";
import { publishClosedVoteResult } from "../lib/public-records.js";
import { castVote, closeVoteSession, openVoteSession } from "../lib/voting.js";
import {
  acceptBillForFirstReadingByChair,
  completeFirstReading,
  createCommitteeReport,
  createBillDraft,
  fileBillByProTempore,
  referBillToCommittee,
  rejectBillForRevisionByChair,
  resubmitBillRevision,
  scheduleFirstReading,
  scheduleSecondReadingVote,
} from "../lib/workflow.js";

export function renderApp(root, context) {
  const currentUser = findUserById(context.currentUserId);
  const senatorProfile = findSenatorByUserId(currentUser.id);
  const membership = senatorProfile
    ? findMembershipBySenatorId(senatorProfile.id)
    : null;
  const selectedBill = findBillById(context.selectedBillId);
  const currentMeeting = meetings.find((item) => item.status === "Scheduled") || meetings[0];
  const publicArchiveFilters = context.publicArchiveFilters || { query: "", result: "All", committeeId: "All" };

  root.innerHTML = renderAppLayout({
    users,
    currentUser,
    body: `
      <section class="hero" aria-labelledby="page-title">
        <div>
          <p class="eyebrow">Milestone 6</p>
          <h1 id="page-title" class="page-title">Live Voting And Public Bill Records</h1>
          <p class="page-copy">
            This mock portal now reflects corrected Senate procedure: Pro Tempore filing,
            Chair-only review, First Reading before committee referral, Second Reading scheduling after committee report submission,
            privacy-preserving live voting, and explicit publication into a public bill archive after close.
          </p>
        </div>
        <span class="role-badge">${currentUser.role}</span>
      </section>

      <section class="layout-grid" aria-label="Milestone 5 workspace">
        ${
          isPublicViewer(currentUser)
            ? `<div class="stack">
                ${renderPublicBillArchive(publicArchiveFilters)}
                ${renderPublicBillDetail({ billId: context.selectedBillId })}
                ${renderCommitteeDirectory({ user: currentUser })}
              </div>
              <div class="stack">
                ${renderPublicVotePopout({ meeting: currentMeeting })}
                <div class="public-safe" data-testid="public-safe-directory-note">
                  Public-safe mode: published records, public vote display, and committee information are visible.
                  Private drafts, rejection notes, open vote totals, and admin controls are hidden.
                </div>
              </div>`
            : `<div class="stack">
          ${renderBillSubmission({
            user: currentUser,
            senatorProfile,
          })}
          ${renderReviewQueue({ user: currentUser })}
          ${renderBillDetail({
            user: currentUser,
            selectedBillId: context.selectedBillId,
          })}
          ${renderMilestone4Controls({
            user: currentUser,
            selectedBill,
          })}
          ${renderLiveVotingControlPanel({
            user: currentUser,
            meeting: currentMeeting,
          })}
          ${renderSenatorVotingScreen({
            user: currentUser,
          })}
          ${renderSenatorOnboarding({
            user: currentUser,
            senatorProfile,
            membership,
          })}
          ${renderPermissionPanel({
            user: currentUser,
            senatorProfile,
            membership,
          })}
          ${
            canSeeAdminControls(currentUser)
              ? `<div class="admin-panel" data-testid="admin-controls">
                  <p class="eyebrow">Admin Placeholder</p>
                  <h2 class="section-title">Future Admin Correction Controls</h2>
                  <p class="card-copy">
                    Admin-only correction flows will be built in a later milestone with audit log entries.
                  </p>
                </div>`
              : ""
          }
        </div>
        <div class="stack">
          <nav class="public-nav" aria-label="Public destinations">
            <a href="#public-archive">Public Archive</a>
            <a href="#public-bill-detail">Public Bill Detail</a>
            <a href="#public-popout">Public Pop-Out</a>
          </nav>
          ${renderLegislationTracker({
            user: currentUser,
            selectedBillId: context.selectedBillId,
          })}
          ${renderMeetingAgenda({ user: currentUser })}
          ${renderPublicVotePopout({
            meeting: currentMeeting,
          })}
          ${renderPublicBillArchive(publicArchiveFilters)}
          ${renderPublicBillDetail({ billId: context.selectedBillId })}
          ${renderCommitteeReportPage({
            user: currentUser,
            bill: selectedBill,
          })}
          ${
            isPublicViewer(currentUser)
              ? `<div class="public-safe" data-testid="public-safe-directory-note">
                  Public-safe mode: committee names, descriptions, chairs, members, and placeholder counts are visible.
                  Admin controls and internal correction details are hidden.
                </div>`
              : ""
          }
          ${renderCommitteeDirectory({ user: currentUser })}
        </div>`
        }
      </section>
    `,
  });

  const userSelect = root.querySelector("[data-action='switch-user']");
  userSelect?.addEventListener("change", (event) => {
    context.onUserChange(event.target.value);
  });

  const confirmButton = root.querySelector("[data-action='confirm-committee']");
  confirmButton?.addEventListener("click", async () => {
    const { confirmMembershipForSenator } = await import(
      "../lib/mock/committee-memberships.js"
    );
    confirmMembershipForSenator(senatorProfile.id);
    context.onCommitteeConfirmed();
  });

  root.querySelector("[data-form='bill-submission']")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const result = createBillDraft({
      user: currentUser,
      senatorProfile,
      title: formData.get("title"),
      billType: formData.get("billType"),
      assignedCommitteeId: formData.get("assignedCommitteeId"),
      plainEnglishSummary: formData.get("plainEnglishSummary"),
      documentUrl: formData.get("documentUrl"),
      notesToReviewers: formData.get("notesToReviewers"),
    });

    if (!result.ok) {
      setMessage(root, "bill-submission", result.error, "error");
      return;
    }

    context.onBillSelected(result.bill.id);
  });

  root.querySelectorAll("[data-action='select-bill']").forEach((button) => {
    button.addEventListener("click", () => context.onBillSelected(button.dataset.billId));
  });

  root.querySelectorAll("[data-action='select-public-record']").forEach((button) => {
    button.addEventListener("click", () => context.onBillSelected(button.dataset.billId));
  });

  root.querySelector("[data-form='public-archive-filter']")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    context.onPublicArchiveFilter({
      query: formData.get("publicRecordSearch") || "",
      result: formData.get("publicRecordResult") || "All",
      committeeId: formData.get("publicRecordCommittee") || "All",
    });
  });

  root.querySelectorAll("[data-action='accept-bill']").forEach((button) => {
    button.addEventListener("click", () => {
      const result = acceptBillForFirstReadingByChair({
        user: currentUser,
        billId: button.dataset.billId,
      });
      if (!result.ok) {
        setMessage(root, "review-action", result.error, "error");
        return;
      }
      context.onBillSelected(result.bill.id);
    });
  });

  root.querySelectorAll("[data-action='reject-bill']").forEach((button) => {
    button.addEventListener("click", () => {
      const panel = button.closest("[data-testid='chair-rejection-panel'], [data-testid='review-controls']");
      const notes = panel?.querySelector("[data-field='rejection-notes']")?.value || "";
      const result = rejectBillForRevisionByChair({
        user: currentUser,
        billId: button.dataset.billId,
        rejectionNotes: notes,
      });
      if (!result.ok) {
        setMessage(root, `review-action-${button.dataset.billId}`, result.error, "error");
        setMessage(root, "review-action", result.error, "error");
        return;
      }
      context.onBillSelected(result.bill.id);
    });
  });

  root.querySelector("[data-form='bill-resubmission']")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const result = resubmitBillRevision({
      user: currentUser,
      billId: form.dataset.billId,
      plainEnglishSummary: formData.get("plainEnglishSummary"),
      documentUrl: formData.get("documentUrl"),
      changeSummary: formData.get("changeSummary"),
      notesToReviewers: formData.get("notesToReviewers"),
    });
    if (!result.ok) {
      setMessage(root, "resubmission", result.error, "error");
      return;
    }
    context.onBillSelected(result.bill.id);
  });

  root.querySelector("[data-form='committee-report']")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const result = createCommitteeReport({
      user: currentUser,
      billId: form.dataset.billId,
      reportTitle: formData.get("reportTitle"),
      recommendation: formData.get("recommendation"),
      reportText: formData.get("reportText"),
      amendmentsSummary: formData.get("amendmentsSummary"),
    });
    if (!result.ok) {
      setMessage(root, "committee-report", result.error, "error");
      return;
    }
    context.onBillSelected(result.report.billId);
  });

  root.querySelectorAll("[data-action='file-bill']").forEach((button) => {
    button.addEventListener("click", () => {
      const result = fileBillByProTempore({
        user: currentUser,
        billId: button.dataset.billId,
      });
      if (!result.ok) {
        setMessage(root, "review-action", result.error, "error");
        return;
      }
      context.onBillSelected(result.bill.id);
    });
  });

  root.querySelectorAll("[data-action='complete-first-reading']").forEach((button) => {
    button.addEventListener("click", () => {
      const result = completeFirstReading({
        user: currentUser,
        billId: button.dataset.billId,
      });
      if (!result.ok) {
        setMessage(root, "first-reading", result.error, "error");
        return;
      }
      context.onBillSelected(result.bill.id);
    });
  });

  root.querySelectorAll("[data-action='schedule-first-reading']").forEach((button) => {
    button.addEventListener("click", () => {
      const result = scheduleFirstReading({
        user: currentUser,
        billId: button.dataset.billId,
        meetingId: button.dataset.meetingId,
      });
      if (!result.ok) {
        setMessage(root, "milestone-4", result.error, "error");
        return;
      }
      context.onBillSelected(result.bill.id);
    });
  });

  root.querySelector("[data-form='refer-committee']")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
      const result = referBillToCommittee({
        user: currentUser,
        billId: form.dataset.billId,
        committeeId: formData.get("committeeId"),
      });
      if (!result.ok) {
        setMessage(root, "milestone-4", result.error, "error");
        return;
      }
      context.onBillSelected(result.bill.id);
  });

  root.querySelector("[data-form='schedule-second-reading']")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const result = scheduleSecondReadingVote({
      user: currentUser,
      billId: form.dataset.billId,
      meetingId: formData.get("meetingId"),
      motionText: formData.get("motionText"),
      billRevisionId: formData.get("billRevisionId"),
      committeeReportId: formData.get("committeeReportId"),
    });
    if (!result.ok) {
      setMessage(root, "milestone-4", result.error, "error");
      return;
    }
    context.onBillSelected(result.bill.id);
  });

  root.querySelectorAll("[data-action='open-vote']").forEach((button) => {
    button.addEventListener("click", () => {
      const result = openVoteSession({
        user: currentUser,
        voteSessionId: button.dataset.voteSessionId,
      });
      if (!result.ok) {
        setMessage(root, "live-vote-control", result.error, "error");
        return;
      }
      context.onBillSelected(result.bill.id);
    });
  });

  root.querySelectorAll("[data-action='close-vote']").forEach((button) => {
    button.addEventListener("click", () => {
      const result = closeVoteSession({
        user: currentUser,
        voteSessionId: button.dataset.voteSessionId,
      });
      if (!result.ok) {
        setMessage(root, "live-vote-control", result.error, "error");
        return;
      }
      context.onBillSelected(result.bill.id);
    });
  });

  root.querySelectorAll("[data-action='cast-vote']").forEach((button) => {
    button.addEventListener("click", () => {
      const result = castVote({
        user: currentUser,
        voteSessionId: button.dataset.voteSessionId,
        choice: button.dataset.choice,
      });
      if (!result.ok) {
        setMessage(root, "senator-vote", result.error, "error");
        return;
      }
      context.onBillSelected(result.voteSession.billId);
    });
  });

  root.querySelectorAll("[data-action='publish-public-record']").forEach((button) => {
    button.addEventListener("click", () => {
      const result = publishClosedVoteResult({
        user: currentUser,
        billId: button.dataset.billId,
        voteSessionId: button.dataset.voteSessionId,
      });
      if (!result.ok) {
        setMessage(root, "public-record-publish", result.error, "error");
        return;
      }
      context.onBillSelected(result.bill.id);
    });
  });
}

function setMessage(root, key, message, tone) {
  const target = root.querySelector(`[data-message='${key}']`);
  if (!target) return;
  target.textContent = message;
  target.dataset.tone = tone;
}
