import { renderAdminDashboard } from "./admin/admin-dashboard.js";
import { renderAuditLogPanel } from "./admin/audit-log-panel.js";
import { renderWorkflowExceptionsPanel } from "./admin/workflow-exceptions-panel.js";
import { renderCommitteeDirectory } from "./committees/committee-directory.js";
import { renderCommitteeReportPage } from "./committees/committee-report-page.js";
import { renderAppLayout } from "./layout/app-layout.js";
import { renderBillDetail } from "./legislation/bill-detail.js";
import { renderBillSubmission } from "./legislation/bill-submission.js";
import { renderLegislationTracker } from "./legislation/legislation-tracker.js";
import { renderMeetingAgenda, renderMilestone4Controls } from "./meetings/meeting-agenda.js";
import { renderSenatorDirectory } from "./members/senator-directory.js";
import { renderSenatorOnboarding } from "./onboarding/senator-onboarding.js";
import { renderPermissionPanel } from "./permissions/permission-panel.js";
import { renderPublicBillArchive } from "./public/public-bill-archive.js";
import { renderPublicBillDetail } from "./public/public-bill-detail.js";
import { renderPublicPortalHome } from "./public/public-portal-home.js";
import { renderReviewQueue } from "./review/review-queue.js";
import { renderLiveVotingControlPanel } from "./voting/live-voting-control-panel.js";
import { renderPublicVotePopout } from "./voting/public-vote-popout.js";
import { renderSenatorVotingScreen } from "./voting/senator-voting-screen.js";

import { users, findUserById } from "../lib/mock/users.js";
import {
  correctBillMetadata,
  correctCommitteeAssignment,
  correctSenatorStatus,
  createClosedVoteCorrectionPlaceholder,
  flagPublicRecordCorrection,
} from "../lib/admin.js";
import { findSenatorByUserId, findSenatorById } from "../lib/mock/senators.js";
import { findMembershipBySenatorId, findMembershipsByCommitteeId } from "../lib/mock/committee-memberships.js";
import { bills, findBillById } from "../lib/mock/bills.js";
import { committees } from "../lib/mock/committees.js";
import { meetings } from "../lib/mock/meetings.js";
import { voteSessions } from "../lib/mock/vote-sessions.js";
import { committeeReports } from "../lib/mock/committee-reports.js";
import { canSeeAdminControls, isPublicViewer, isSenator, isChairOfSenate, isProTempore, isAdmin } from "../lib/permissions.js";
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
  getVisibleBillsForUser,
  canCurrentUserScheduleFirstReading,
  canCurrentUserScheduleSecondReadingVote,
  canCurrentUserCreateCommitteeReport,
  BILL_STATUSES,
} from "../lib/workflow.js";
import { statusChipClass, formatDate, bindLegislationTrackerEvents } from "./legislation/legislation-tracker.js";

export function renderApp(root, context) {
  const currentUser = findUserById(context.currentUserId);
  const senatorProfile = findSenatorByUserId(currentUser.id);
  const membership = senatorProfile
    ? findMembershipBySenatorId(senatorProfile.id)
    : null;
  const selectedBill = findBillById(context.selectedBillId);
  const currentMeeting = meetings.find((item) => item.status === "Scheduled") || meetings[0];
  const publicArchiveFilters = context.publicArchiveFilters || { query: "", result: "All", committeeId: "All" };

  // Parse location hash
  let hash = window.location.hash || "";

  // Normalise legacy hash anchors if they do not have a slash
  if (hash && !hash.startsWith("#/")) {
    const path = hash.replace(/^#/, "");
    if (path === "dashboard") hash = "#/dashboard";
    else if (path === "legislation") hash = "#/legislation";
    else if (path === "committees") hash = "#/committees";
    else if (path === "meetings") hash = "#/meetings";
    else if (path === "live-voting") hash = "#/voting/control";
    else if (path === "public-archive") hash = "#/public/archive";
    else if (path === "review-queue") hash = "#/review";
    else if (path === "admin-dashboard") hash = "#/admin";
    else if (path === "bill-submission") hash = "#/legislation/new";
    else if (path === "members") hash = "#/committees";
    else if (path === "public-popout") hash = "#/voting/public-popout";
    else if (path === "public-bill-detail") hash = "#/public/archive";
    else hash = "#/" + path;

    window.location.hash = hash;
  }

  // Default routes based on role
  if (!hash || hash === "#/") {
    if (isPublicViewer(currentUser)) {
      hash = "#/public/archive";
    } else {
      hash = "#/dashboard";
    }
    window.location.hash = hash;
  }

  // Enforce Permission Guards
  const isPublic = isPublicViewer(currentUser);
  const isAdminUser = isAdmin(currentUser);

  // Define public paths allowed for Public Viewer
  const isPublicPath = 
    hash === "#/voting/public-popout" || 
    hash === "#/public/archive" || 
    hash.startsWith("#/public/bills/");

  if (isPublic && !isPublicPath) {
    window.location.hash = "#/public/archive";
    return;
  }

  // Prevent non-admin users from accessing admin routes
  if (hash.startsWith("#/admin") && !isAdminUser) {
    window.location.hash = "#/dashboard";
    return;
  }

  // Prevent unauthorized users from Review Queue
  if (hash === "#/review" && !(isChairOfSenate(currentUser) || isProTempore(currentUser) || isAdminUser)) {
    window.location.hash = "#/dashboard";
    return;
  }

  // Prevent unauthorized users from Voting Control
  if (hash === "#/voting/control" && !(isChairOfSenate(currentUser) || isProTempore(currentUser) || isAdminUser)) {
    window.location.hash = "#/dashboard";
    return;
  }

  // Parse route components
  const pathParts = hash.replace(/^#\//, "").split("/").filter(Boolean);
  const primaryRoute = pathParts[0];

  let bodyHtml = "";

  if (primaryRoute === "dashboard") {
    bodyHtml = `
      ${renderDashboardHero({ currentUser, senatorProfile, membership, currentMeeting })}
      <div style="margin-top: 24px; display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));">
        ${isSenator(currentUser) ? `
          <a class="card" href="#/legislation/new" style="text-decoration: none; padding: 18px; color: var(--text);">
            <h3 class="section-title icon-title" style="margin-bottom: 8px; color: var(--primary);">
              <span class="material-symbols-outlined">add_circle</span> Propose Legislation
            </h3>
            <p class="card-copy" style="margin: 0;">Submit a new bill or resolution draft for Pro Tempore filing and Chair review.</p>
          </a>
          <a class="card" href="#/voting/senator" style="text-decoration: none; padding: 18px; color: var(--text);">
            <h3 class="section-title icon-title" style="margin-bottom: 8px; color: var(--primary);">
              <span class="material-symbols-outlined">how_to_vote</span> Cast Your Vote
            </h3>
            <p class="card-copy" style="margin: 0;">Access active senate voting sessions and cast your vote on pending motions.</p>
          </a>
        ` : ""}
        <a class="card" href="#/legislation" style="text-decoration: none; padding: 18px; color: var(--text);">
          <h3 class="section-title icon-title" style="margin-bottom: 8px; color: var(--primary);">
            <span class="material-symbols-outlined">gavel</span> Legislation Tracker
          </h3>
          <p class="card-copy" style="margin: 0;">Monitor the status and progress of all filed bills through the legislative pipeline.</p>
        </a>
        <a class="card" href="#/meetings" style="text-decoration: none; padding: 18px; color: var(--text);">
          <h3 class="section-title icon-title" style="margin-bottom: 8px; color: var(--primary);">
            <span class="material-symbols-outlined">event</span> Senate Meetings
          </h3>
          <p class="card-copy" style="margin: 0;">Check scheduled meeting dates, locations, agendas, and quorum statistics.</p>
        </a>
      </div>
    `;
  } 
  else if (primaryRoute === "onboarding") {
    bodyHtml = renderSenatorOnboarding({ user: currentUser, senatorProfile, membership });
  } 
  else if (primaryRoute === "committees") {
    const committeeId = pathParts[1];
    if (committeeId) {
      bodyHtml = renderCommitteeDetailPage(committeeId, currentUser);
    } else {
      bodyHtml = renderCommitteeDirectory({ user: currentUser });
    }
  } 
  else if (primaryRoute === "legislation") {
    if (pathParts[1] === "new") {
      bodyHtml = renderBillSubmission({ user: currentUser, senatorProfile });
    } else if (pathParts[1]) {
      const billId = pathParts[1];
      const targetBill = findBillById(billId);
      bodyHtml = `
        ${renderBillDetail({ user: currentUser, selectedBillId: billId })}
        ${targetBill && canSeeBillActions(currentUser, targetBill) ? `
          <div style="margin-top: 18px;">
            ${renderMilestone4Controls({ user: currentUser, selectedBill: targetBill })}
          </div>
        ` : ""}
        ${targetBill && targetBill.status === "Committee Report Pending" && canCurrentUserCreateCommitteeReport(currentUser, targetBill) ? `
          <div style="margin-top: 18px;">
            ${renderCommitteeReportPage({ user: currentUser, bill: targetBill })}
          </div>
        ` : ""}
      `;
    } else {
      bodyHtml = renderLegislationTracker({ user: currentUser, selectedBillId: context.selectedBillId });
    }
  } 
  else if (primaryRoute === "review") {
    bodyHtml = renderReviewQueue({ user: currentUser });
  } 
  else if (primaryRoute === "meetings") {
    const meetingId = pathParts[1];
    if (meetingId && pathParts[2] === "agenda") {
      bodyHtml = renderMeetingAgenda({ user: currentUser, meetingId });
    } else {
      bodyHtml = renderMeetingsPage();
    }
  } 
  else if (primaryRoute === "voting") {
    const sub = pathParts[1];
    if (sub === "control") {
      bodyHtml = renderLiveVotingControlPanel({ user: currentUser, meeting: currentMeeting });
    } else if (sub === "senator") {
      bodyHtml = renderSenatorVotingScreen({ user: currentUser });
    } else if (sub === "public-popout") {
      bodyHtml = renderPublicVotePopout({ meeting: currentMeeting });
    }
  } 
  else if (primaryRoute === "public") {
    const sub = pathParts[1];
    if (sub === "archive") {
      bodyHtml = renderPublicBillArchive(publicArchiveFilters);
    } else if (sub === "bills") {
      const billId = pathParts[2];
      bodyHtml = renderPublicBillDetail({ billId });
    }
  } 
  else if (primaryRoute === "admin") {
    const sub = pathParts[1];
    if (sub === "audit-log") {
      bodyHtml = renderAuditLogPanel({ user: currentUser, limit: Infinity });
    } else if (sub === "workflow-exceptions") {
      bodyHtml = renderWorkflowExceptionsPanel();
    } else {
      bodyHtml = renderAdminDashboard({ user: currentUser });
    }
  }

  // Render full application template
  root.innerHTML = renderAppLayout({
    users,
    currentUser,
    body: bodyHtml,
    currentHash: hash
  });

  // Re-register all event listeners
  bindEventListeners(root, context, currentUser, senatorProfile, publicArchiveFilters);
}

function canSeeBillActions(user, bill) {
  return isSenator(user) && (
    canCurrentUserScheduleFirstReading(user, bill) ||
    bill.status === "Scheduled for First Reading" ||
    bill.status === "First Reading Completed" ||
    canCurrentUserScheduleSecondReadingVote(user, bill)
  );
}


function renderCommitteeDetailPage(committeeId, currentUser) {
  const committee = committees.find(c => c.id === committeeId);
  if (!committee) {
    return `<div class="card"><div class="empty-state">Committee not found.</div></div>`;
  }
  const chair = committee.chairSenatorProfileId ? findSenatorById(committee.chairSenatorProfileId) : null;
  const memberships = findMembershipsByCommitteeId(committee.id);
  const members = memberships.map(m => findSenatorById(m.senatorProfileId)).filter(Boolean);
  
  const referredBills = bills.filter(b => b.assignedCommitteeId === committee.id);
  const reports = committeeReports.filter(r => r.committeeId === committee.id);

  return `
    <article class="card">
      <div class="card-header">
        <div>
          <p class="eyebrow">Committee Detail</p>
          <h2 class="card-title">${committee.name}</h2>
          <p class="card-copy">${committee.description}</p>
        </div>
      </div>
      
      <dl class="details-grid">
        ${detail("Chair", chair ? `${chair.firstName} ${chair.lastName}` : "No chair on file")}
        ${detail("Meeting time", committee.meetingTime)}
        ${detail("Status", committee.isActive ? "Active" : "Inactive")}
      </dl>

      <section style="margin-top: 24px;">
        <h3 class="section-title">Roster / Members</h3>
        <ul class="member-list">
          ${members.map(m => `<li>${m.firstName} ${m.lastName}</li>`).join("") || "<li>No members assigned</li>"}
        </ul>
      </section>

      <section style="margin-top: 24px;">
        <h3 class="section-title">Legislation Referred</h3>
        ${referredBills.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Bill</th>
                  <th>Title</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${referredBills.map(b => `
                  <tr>
                    <td><button type="button" class="link-button" data-action="select-bill" data-bill-id="${b.id}">${b.billNumber}</button></td>
                    <td>${b.title}</td>
                    <td><span class="chip ${statusChipClass(b.status)}">${b.status}</span></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        ` : `<div class="empty-state">No legislation has been referred to this committee.</div>`}
      </section>

      <section style="margin-top: 24px;">
        <h3 class="section-title">Committee Reports Submitted</h3>
        ${reports.length ? `
          <div class="directory-list">
            ${reports.map(r => `
              <div class="note">
                <strong>${r.reportTitle}</strong> - Recommendation: ${r.recommendation}
                <p>${r.reportText}</p>
              </div>
            `).join("")}
          </div>
        ` : `<div class="empty-state">No reports submitted by this committee yet.</div>`}
      </section>
    </article>
  `;
}

function renderMeetingsPage() {
  return `
    <article class="card">
      <div class="card-header">
        <div>
          <p class="eyebrow">Meetings</p>
          <h2 class="card-title">Scheduled Senate Meetings</h2>
          <p class="card-copy">View upcoming meetings, quorum requirements, and agendas.</p>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Meeting Title</th>
              <th>Date / Time</th>
              <th>Location</th>
              <th>Quorum Required</th>
              <th>Agenda Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${meetings.map(m => `
              <tr>
                <td><strong>${m.title}</strong></td>
                <td>${m.meetingDate} at ${m.startTime}</td>
                <td>${m.location}</td>
                <td>${m.quorumRequired} senators</td>
                <td><span class="chip ${m.agendaPublishedAt ? "chip-success" : "chip-warning"}">${m.agendaPublishedAt ? "Published" : "Draft"}</span></td>
                <td><a href="#/meetings/${m.id}/agenda" class="link-button">View Agenda</a></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </article>
  `;
}

function renderDashboardHero({ currentUser, senatorProfile, membership, currentMeeting }) {
  const reviewCount = bills.filter((bill) => ["Draft Submitted", "Resubmitted", "Filed by Pro Tempore", "Under Chair Review"].includes(bill.status)).length;
  const activeBillCount = bills.filter((bill) => !["Public Record Published"].includes(bill.status)).length;
  const scheduledVotes = voteSessions.filter((session) => session.status === "Pending" || session.status === "Open").length;
  const presentCount = currentMeeting?.senatorsPresentCount || 0;
  const selectedCommittee = membership
    ? committees.find((committee) => committee.id === membership.committeeId)
    : null;

  return `
    <section class="dashboard" id="dashboard" aria-labelledby="dashboard-title">
      <div class="dashboard-heading">
        <div>
          <p class="eyebrow">Milestone 7 Page-Based Portal</p>
          <h1 id="dashboard-title" class="page-title">Welcome back, ${senatorProfile ? "Senator" : currentUser.role}.</h1>
          <p class="page-copy">
            Review legislation, file drafts, prepare agendas, and verify audited records while preserving the corrected ASG workflow.
          </p>
        </div>
        <span class="role-badge">${currentUser.role}</span>
      </div>

      <div class="stat-grid" aria-label="Portal summary">
        ${statCard("gavel", "Active Bills", activeBillCount, "primary")}
        ${statCard("pending_actions", "Awaiting Review", reviewCount, "primary")}
        ${statCard("view_list", "Next Agenda", currentMeeting ? "1" : "0", "primary")}
        ${statCard("how_to_vote", "Votes Scheduled", scheduledVotes, "primary")}
        ${statCard("groups", "Senators Present", `${presentCount}/${currentMeeting?.quorumRequired ? currentMeeting.quorumRequired * 2 : 0}`, "dark")}
        ${statCard("account_tree", "Committees Active", committees.filter((committee) => committee.isActive).length, "dark")}
      </div>

      <div class="dashboard-secondary">
        <section class="context-card accent-card" style="cursor: pointer;" onclick="window.location.hash='#/meetings/${currentMeeting?.id || ""}/agenda'">
          <div class="context-card-title">
            <span class="material-symbols-outlined" aria-hidden="true">event_upcoming</span>
            <h2>Upcoming Senate Meeting</h2>
          </div>
          <p class="eyebrow">${currentMeeting?.title || "No scheduled meeting"}</p>
          <p class="context-card-headline">${currentMeeting ? `${currentMeeting.meetingDate} at ${currentMeeting.startTime}` : "No meeting scheduled"}</p>
          <div class="context-row">
            <span>${currentMeeting?.location || "Location pending"}</span>
            <span>Quorum ${currentMeeting?.quorumRequired || "pending"}</span>
          </div>
        </section>
        <section class="context-card" style="cursor: pointer;" onclick="window.location.hash='#/committees/${selectedCommittee?.id || ""}'">
          <div class="context-card-title">
            <span class="material-symbols-outlined" aria-hidden="true">groups</span>
            <h2>Your Committee</h2>
          </div>
          <p class="context-card-headline">${selectedCommittee?.name || "No committee on file"}</p>
          <div class="context-row">
            <span>${selectedCommittee?.meetingTime || "Meeting time pending"}</span>
            <span>${membership?.confirmationStatus || "Not confirmed"}</span>
          </div>
        </section>
      </div>
    </section>
  `;
}

function statCard(icon, label, value, tone) {
  return `
    <article class="stat-card">
      <div class="stat-label-row">
        <span>${label}</span>
        <span class="material-symbols-outlined" aria-hidden="true">${icon}</span>
      </div>
      <strong class="${tone === "primary" ? "text-primary" : ""}">${value}</strong>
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

function setMessage(root, key, message, tone) {
  const target = root.querySelector(`[data-message='${key}']`);
  if (!target) return;
  target.textContent = message;
  target.dataset.tone = tone;
}

function bindEventListeners(root, context, currentUser, senatorProfile, publicArchiveFilters) {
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
    window.location.hash = `#/legislation/${result.bill.id}`;
  });

  bindLegislationTrackerEvents(root, context);

  root.querySelectorAll("[data-action='select-bill']").forEach((button) => {
    button.addEventListener("click", () => {
      const nextId = button.dataset.billId;
      context.onBillSelected(nextId);
      window.location.hash = `#/legislation/${nextId}`;
    });
  });

  root.querySelectorAll("[data-action='select-public-record']").forEach((button) => {
    button.addEventListener("click", () => {
      const nextId = button.dataset.billId;
      context.onBillSelected(nextId);
      window.location.hash = `#/public/bills/${nextId}`;
    });
  });

  const pubArchiveForm = root.querySelector("[data-form='public-archive-filter']");
  if (pubArchiveForm) {
    const handlePubUpdate = () => {
      const formData = new FormData(pubArchiveForm);
      context.onPublicArchiveFilter({
        query: formData.get("publicRecordSearch") || "",
        result: formData.get("publicRecordResult") || "All",
        committeeId: formData.get("publicRecordCommittee") || "All",
      });
    };

    pubArchiveForm.addEventListener("submit", (event) => {
      event.preventDefault();
      handlePubUpdate();
    });

    pubArchiveForm.querySelectorAll("select").forEach(select => {
      select.addEventListener("change", handlePubUpdate);
    });

    pubArchiveForm.querySelector("input[name='publicRecordSearch']")?.addEventListener("change", handlePubUpdate);
  }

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
      window.location.hash = `#/legislation/${result.bill.id}`;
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
      window.location.hash = `#/legislation/${result.bill.id}`;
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
    window.location.hash = `#/legislation/${result.bill.id}`;
  });

  root.querySelectorAll("[data-form='committee-report']").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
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
        const msgEl = form.querySelector("[data-message='committee-report']");
        if (msgEl) {
          msgEl.textContent = result.error;
          msgEl.dataset.tone = "error";
        } else {
          setMessage(root, "committee-report", result.error, "error");
        }
        return;
      }
      context.onBillSelected(result.report.billId);
      window.location.hash = `#/legislation/${result.report.billId}`;
    });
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
      window.location.hash = `#/legislation/${result.bill.id}`;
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
      window.location.hash = `#/legislation/${result.bill.id}`;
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
      window.location.hash = `#/legislation/${result.bill.id}`;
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
    window.location.hash = `#/legislation/${result.bill.id}`;
  });

  root.querySelectorAll("[data-form='schedule-second-reading']").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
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
        const msgEl = form.querySelector("[data-message='milestone-4']");
        if (msgEl) {
          msgEl.textContent = result.error;
          msgEl.dataset.tone = "error";
        } else {
          setMessage(root, "milestone-4", result.error, "error");
        }
        return;
      }
      context.onBillSelected(result.bill.id);
      window.location.hash = `#/legislation/${result.bill.id}`;
    });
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
      window.location.hash = `#/public/bills/${result.bill.id}`;
    });
  });

  root.querySelector("[data-form='admin-senator-status-correction']")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const result = correctSenatorStatus({
      user: currentUser,
      senatorProfileId: formData.get("senatorProfileId"),
      activeStatus: formData.get("activeStatus"),
      votingEligible: formData.get("votingEligible") === "true",
      reason: formData.get("reason"),
    });
    if (!result.ok) {
      setMessage(root, "admin-senator-status", result.error, "error");
      return;
    }
    context.onCommitteeConfirmed();
  });

  root.querySelector("[data-form='admin-committee-assignment-correction']")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const result = correctCommitteeAssignment({
      user: currentUser,
      senatorProfileId: formData.get("senatorProfileId"),
      committeeId: formData.get("committeeId"),
      reason: formData.get("reason"),
    });
    if (!result.ok) {
      setMessage(root, "admin-committee-assignment", result.error, "error");
      return;
    }
    context.onCommitteeConfirmed();
  });

  root.querySelector("[data-form='admin-bill-metadata-correction']")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const result = correctBillMetadata({
      user: currentUser,
      billId: formData.get("billId"),
      title: formData.get("title"),
      sponsorSenatorProfileId: formData.get("sponsorSenatorProfileId"),
      assignedCommitteeId: formData.get("assignedCommitteeId"),
      status: formData.get("status"),
      reason: formData.get("reason"),
    });
    if (!result.ok) {
      setMessage(root, "admin-bill-metadata", result.error, "error");
      return;
    }
    context.onBillSelected(result.bill.id);
  });

  root.querySelector("[data-form='admin-closed-vote-correction']")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const result = createClosedVoteCorrectionPlaceholder({
      user: currentUser,
      voteSessionId: formData.get("voteSessionId"),
      field: formData.get("field"),
      correctedValue: formData.get("correctedValue"),
      reason: formData.get("reason"),
    });
    if (!result.ok) {
      setMessage(root, "admin-closed-vote", result.error, "error");
      return;
    }
    context.onBillSelected(result.voteSession.billId);
  });

  root.querySelector("[data-form='admin-public-record-correction']")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const result = flagPublicRecordCorrection({
      user: currentUser,
      publicRecordId: formData.get("publicRecordId"),
      reason: formData.get("reason"),
    });
    if (!result.ok) {
      setMessage(root, "admin-public-record", result.error, "error");
      return;
    }
    context.onBillSelected(result.publicBillRecord.billId);
  });
}
