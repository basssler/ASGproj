import { users } from "../lib/mock/users.js";
import { bills } from "../lib/mock/bills.js";
import { voteSessions } from "../lib/mock/vote-sessions.js";
import { auditLogs } from "../lib/mock/audit-logs.js";
import { committeeReports } from "../lib/mock/committee-reports.js";
import { publicBillRecords } from "../lib/mock/public-bill-records.js";

// Setup browser globals for Node.js execution environment
globalThis.window = {
  location: {
    hash: "#/dashboard"
  }
};
globalThis.document = {
  querySelector: () => ({ addEventListener: () => {} }),
  querySelectorAll: () => []
};

// Import component under test after globals are ready
const { renderApp } = await import("../components/app.js");
const { renderMeetingAgenda } = await import("../components/meetings/meeting-agenda.js");
const { renderSenatorOnboarding } = await import("../components/onboarding/senator-onboarding.js");

const failures = [];
function assert(condition, message) {
  if (!condition) failures.push(message);
}

function userById(userId) {
  return users.find((user) => user.id === userId);
}

const adminUser = userById("user-admin-elena");
const senatorUser = userById("user-senator-maya");
const publicUser = userById("user-public");

const rootMock = {
  innerHTML: "",
  querySelector: (sel) => {
    if (sel === "[data-action='switch-user']") {
      return { addEventListener: () => {} };
    }
    return null;
  },
  querySelectorAll: () => []
};

// --- GUARDRAIL 1 & 5: State Persistence Check ---
const billsCountBefore = bills.length;
const votesCountBefore = voteSessions.length;
const reportsCountBefore = committeeReports.length;
const publicCountBefore = publicBillRecords.length;
const auditCountBefore = auditLogs.length;

// Render different pages simulating hash changes
globalThis.window.location.hash = "#/dashboard";
renderApp(rootMock, { currentUserId: senatorUser.id });

globalThis.window.location.hash = "#/legislation";
renderApp(rootMock, { currentUserId: senatorUser.id });

globalThis.window.location.hash = "#/voting/senator";
renderApp(rootMock, { currentUserId: senatorUser.id });

assert(bills.length === billsCountBefore, "Hash navigation must not reset submitted bills count.");
assert(voteSessions.length === votesCountBefore, "Hash navigation must not reset vote sessions count.");
assert(committeeReports.length === reportsCountBefore, "Hash navigation must not reset committee reports count.");
assert(publicBillRecords.length === publicCountBefore, "Hash navigation must not reset public records count.");
assert(auditLogs.length === auditCountBefore, "Hash navigation must not reset audit logs count.");


// --- GUARDRAIL 3: Public Viewer Route Guards ---
globalThis.window.location.hash = "#/dashboard";
renderApp(rootMock, { currentUserId: publicUser.id });
assert(globalThis.window.location.hash === "#/public", "Public Viewer must be redirected away from internal dashboard.");

globalThis.window.location.hash = "#/admin";
renderApp(rootMock, { currentUserId: publicUser.id });
assert(globalThis.window.location.hash === "#/public", "Public Viewer must be redirected away from admin dashboard.");

globalThis.window.location.hash = "#/voting/senator";
renderApp(rootMock, { currentUserId: publicUser.id });
assert(globalThis.window.location.hash === "#/public", "Public Viewer must be redirected away from senator voting.");

// Public Viewer allowed views
globalThis.window.location.hash = "#/public/archive";
renderApp(rootMock, { currentUserId: publicUser.id });
assert(globalThis.window.location.hash === "#/public/archive", "Public Viewer is allowed to see public archive.");

// Public URLs use the public shell and public-safe visibility even during an internal preview.
globalThis.window.location.hash = "#/public";
renderApp(rootMock, { currentUserId: senatorUser.id });
const internalPublicPreviewHtml = rootMock.innerHTML;
assert(!internalPublicPreviewHtml.includes('<div class="nav-group-title">Main</div>'), "Public URLs must not expose internal navigation.");
assert(!internalPublicPreviewHtml.includes('data-action="switch-user"'), "Public URLs must not expose the role preview control.");
assert(internalPublicPreviewHtml.includes("Return to workspace"), "An internal user previewing the public portal should have an explicit return path.");
assert(!internalPublicPreviewHtml.includes("Library Extended Hours Bill"), "Rejected drafts must not appear on a public URL.");

globalThis.window.location.hash = "#/public/legislation/bill-library-hours";
renderApp(rootMock, { currentUserId: senatorUser.id });
assert(rootMock.innerHTML.includes("This draft is not public."), "A public detail URL must enforce public visibility for rejected drafts.");


// --- GUARDRAIL 3: Senator / Non-Admin Route Guards ---
globalThis.window.location.hash = "#/admin";
renderApp(rootMock, { currentUserId: senatorUser.id });
assert(globalThis.window.location.hash === "#/dashboard", "Non-admin Senator must be redirected away from admin dashboard.");


// --- GUARDRAIL 4: Meeting Agenda Cleanliness ---
const agendaHtml = renderMeetingAgenda({ user: senatorUser });
assert(agendaHtml.includes('data-testid="meeting-agenda"'), "Meeting agenda element exists.");
assert(!agendaHtml.includes("Live Voting Control Panel") && !agendaHtml.includes('data-testid="live-voting-control-panel"'), "Meeting Agenda must not render the full Live Voting Control Panel.");
assert(!agendaHtml.includes("Senator Voting") && !agendaHtml.includes('data-testid="senator-voting-screen"'), "Meeting Agenda must not render the Senator Voting Screen.");
assert(!agendaHtml.includes("Workflow Exceptions") && !agendaHtml.includes('data-testid="workflow-exceptions-panel"'), "Meeting Agenda must not render Admin/Workflow Exception panels.");
assert(!agendaHtml.includes("Recent Sensitive Actions") && !agendaHtml.includes('data-testid="audit-log-panel"'), "Meeting Agenda must not render the Audit Log panel.");
assert(agendaHtml.includes("#/voting/control"), "Meeting Agenda compact panel must link to Voting Control (#/voting/control).");


// --- ONBOARDING WORDING VALIDATION ---
const onboardingHtml = renderSenatorOnboarding({ user: senatorUser, senatorProfile: { firstName: "Maya", lastName: "Lin", activeStatus: "active" }, membership: { confirmationStatus: "pending_confirmation" } });
assert(onboardingHtml.includes("Confirm Assigned Committee"), "Onboarding must show required heading 'Confirm Assigned Committee'.");
assert(onboardingHtml.includes("Confirm the committee you have already been assigned to."), "Onboarding must show required copy.");
assert(!onboardingHtml.includes("Apply for a committee"), "Onboarding must not say 'Apply for a committee'.");
assert(!onboardingHtml.includes("Choose your committee"), "Onboarding must not say 'Choose your committee'.");
assert(!onboardingHtml.includes("Request committee placement"), "Onboarding must not say 'Request committee placement'.");


// --- NAVIGATION SIDEBAR VALIDATION ---
globalThis.window.location.hash = "#/dashboard";
renderApp(rootMock, { currentUserId: adminUser.id });
const adminNavHtml = rootMock.innerHTML;

assert(adminNavHtml.includes('<div class="nav-group-title">Main</div>'), "Sidebar contains Main navigation group.");
assert(adminNavHtml.includes('<div class="nav-group-title">Senate Operations</div>'), "Sidebar contains Senate Operations navigation group.");
assert(adminNavHtml.includes('<div class="nav-group-title">Public Records</div>'), "Sidebar contains Public Records navigation group.");
assert(adminNavHtml.includes('<div class="nav-group-title">Administration</div>'), "Sidebar contains Administration navigation group.");

// Public Viewer nav scope
globalThis.window.location.hash = "#/public/archive";
renderApp(rootMock, { currentUserId: publicUser.id });
const publicNavHtml = rootMock.innerHTML;
assert(!publicNavHtml.includes('<div class="nav-group-title">Main</div>'), "Public Viewer must not see Main group.");
assert(!publicNavHtml.includes('<div class="nav-group-title">Senate Operations</div>'), "Public Viewer must not see Senate Operations group.");
assert(!publicNavHtml.includes('<div class="nav-group-title">Administration</div>'), "Public Viewer must not see Administration group.");
assert(publicNavHtml.includes('<div class="nav-group-title">Public Records</div>'), "Public Viewer must see Public Records group.");


// --- LEGISLATION FILTER/SORT VALIDATION ---
globalThis.window.location.hash = "#/legislation";
renderApp(rootMock, { currentUserId: senatorUser.id });
const legislationHtml = rootMock.innerHTML;

assert(legislationHtml.includes('name="legislationSort"'), "Legislation page contains sorting selector.");
assert(legislationHtml.includes('value="updatedAt-desc" selected'), "Default display sorting option 'updatedAt-desc' (newest first) is selected.");
assert(legislationHtml.includes('name="legislationStatus"'), "Legislation page contains status filter dropdown.");
assert(legislationHtml.includes('name="legislationCommittee"'), "Legislation page contains committee filter dropdown.");


// --- LEGISLATION COMMITTEE CHAIR REPORT POPUP VALIDATION ---
const chairUser = userById("user-chair-amara");
globalThis.window.location.hash = "#/legislation";
renderApp(rootMock, { currentUserId: chairUser.id });
const chairLegislationHtml = rootMock.innerHTML;
assert(chairLegislationHtml.includes('data-form="committee-report"'), "Committee report form must pop up under legislation list for a committee chair.");
assert(chairLegislationHtml.includes('Textbook Affordability Resolution'), "Committee report form must refer to textbook affordability resolution.");




// --- REVIEW QUEUE SCHEDULING FORM VALIDATION ---
const testBill = bills.find(b => b.id === "bill-meal-plan");
const originalStatus = testBill.status;
testBill.status = "Committee Report Submitted";
const chairOfSenateUser = userById("user-luis");
globalThis.window.location.hash = "#/review";
renderApp(rootMock, { currentUserId: chairOfSenateUser.id });
const reviewHtml = rootMock.innerHTML;
testBill.status = originalStatus; // Restore
assert(reviewHtml.includes('data-form="schedule-second-reading"'), "Review page must contain schedule second reading form for report-submitted bills.");


// --- REVIEW QUEUE PUBLISH TO RECORD VALIDATION ---
globalThis.window.location.hash = "#/review";
renderApp(rootMock, { currentUserId: chairOfSenateUser.id });
const reviewPublishHtml = rootMock.innerHTML;
assert(reviewPublishHtml.includes('data-action="publish-public-record"'), "Review page must contain publish to public record button.");
assert(reviewPublishHtml.includes('Parking Safety Lighting Bill'), "Review page must contain the Parking Safety Lighting Bill awaiting publication.");


// --- PUBLIC VOTE DISPLAY MULTIPLE VOTES VALIDATION ---
const secondOpenSession = {
  id: "vote-session-temp-test",
  meetingId: "meeting-2026-05-28",
  agendaItemId: "agenda-temp-test",
  billId: "bill-student-fee",
  billRevisionId: "revision-student-fee-1",
  committeeReportId: null,
  motionText: "Motion to pass Student Fee Transparency Act.",
  motionType: "Pass",
  status: "Open",
  openedByUserId: "user-luis",
  closedByUserId: null,
  openedAt: "2026-05-28T14:00:00.000Z",
  closedAt: null,
  timerSeconds: 60,
  quorumRequired: 3,
  quorumMet: null,
  yesCount: 0,
  noCount: 0,
  abstainCount: 0,
  presentCount: 0,
  finalResult: null,
  publishedAt: null,
  createdAt: "2026-05-28T14:00:00.000Z",
  updatedAt: "2026-05-28T14:00:00.000Z",
};
voteSessions.push(secondOpenSession);
const { renderPublicVotePopout } = await import("../components/voting/public-vote-popout.js");
const popoutHtml = renderPublicVotePopout({ meeting: { id: "meeting-2026-05-28" } });
voteSessions.pop(); // Clean up
assert(popoutHtml.includes('id="public-popout-vote-test-1"'), "Public vote display renders the first open vote.");
assert(popoutHtml.includes('id="public-popout-vote-session-temp-test"'), "Public vote display renders the second open vote concurrently.");


// --- OUTPUT RESULTS ---
if (failures.length) {
  console.error("Page Architecture Validation FAILED:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
} else {
  console.log("Page Architecture Validation PASSED successfully.");
  process.exit(0);
}
