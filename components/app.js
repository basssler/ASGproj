import { renderCommitteeDirectory } from "./committees/committee-directory.js";
import { renderCommitteeReportPage } from "./committees/committee-report-page.js";
import { renderAppLayout } from "./layout/app-layout.js";
import { renderBillDetail } from "./legislation/bill-detail.js";
import { renderBillSubmission } from "./legislation/bill-submission.js";
import { renderLegislationTracker } from "./legislation/legislation-tracker.js";
import { renderSenatorOnboarding } from "./onboarding/senator-onboarding.js";
import { renderPermissionPanel } from "./permissions/permission-panel.js";
import { renderReviewQueue } from "./review/review-queue.js";
import { users, findUserById } from "../lib/mock/users.js";
import { findSenatorByUserId } from "../lib/mock/senators.js";
import { findMembershipBySenatorId } from "../lib/mock/committee-memberships.js";
import { findBillById } from "../lib/mock/bills.js";
import { canSeeAdminControls, isPublicViewer } from "../lib/permissions.js";
import {
  acceptBillForFirstReading,
  attachCommitteeReportToBill,
  completeFirstReading,
  createCommitteeReport,
  createBillDraft,
  rejectBillForRevision,
  resubmitBillRevision,
} from "../lib/workflow.js";

export function renderApp(root, context) {
  const currentUser = findUserById(context.currentUserId);
  const senatorProfile = findSenatorByUserId(currentUser.id);
  const membership = senatorProfile
    ? findMembershipBySenatorId(senatorProfile.id)
    : null;
  const selectedBill = findBillById(context.selectedBillId);

  root.innerHTML = renderAppLayout({
    users,
    currentUser,
    body: `
      <section class="hero" aria-labelledby="page-title">
        <div>
          <p class="eyebrow">Milestone 3</p>
          <h1 id="page-title" class="page-title">Committee Reports And First Reading</h1>
          <p class="page-copy">
            This mock portal now attaches committee reports to accepted bills and completes
            First Reading only after the report requirement is satisfied.
          </p>
        </div>
        <span class="role-badge">${currentUser.role}</span>
      </section>

      <section class="layout-grid" aria-label="Milestone 3 workspace">
        <div class="stack">
          ${renderBillSubmission({
            user: currentUser,
            senatorProfile,
          })}
          ${renderReviewQueue({ user: currentUser })}
          ${renderBillDetail({
            user: currentUser,
            selectedBillId: context.selectedBillId,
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
          ${renderLegislationTracker({
            user: currentUser,
            selectedBillId: context.selectedBillId,
          })}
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
        </div>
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

  root.querySelectorAll("[data-action='accept-bill']").forEach((button) => {
    button.addEventListener("click", () => {
      const result = acceptBillForFirstReading({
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
      const notes = root.querySelector("[data-field='rejection-notes']")?.value || "";
      const result = rejectBillForRevision({
        user: currentUser,
        billId: button.dataset.billId,
        rejectionNotes: notes,
      });
      if (!result.ok) {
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

  root.querySelectorAll("[data-action='attach-report']").forEach((button) => {
    button.addEventListener("click", () => {
      const result = attachCommitteeReportToBill({
        user: currentUser,
        billId: button.dataset.billId,
        reportId: button.dataset.reportId,
      });
      if (!result.ok) {
        setMessage(root, "report-action", result.error, "error");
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
}

function setMessage(root, key, message, tone) {
  const target = root.querySelector(`[data-message='${key}']`);
  if (!target) return;
  target.textContent = message;
  target.dataset.tone = tone;
}
