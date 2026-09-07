import { escapeHtml as h, safeHref } from "../../lib/html.js";

const icon = (name) => `<span class="material-symbols-outlined" aria-hidden="true">${name}</span>`;
const roles = (context, ...allowed) => allowed.includes(context?.user?.role);
export const activeSenator = (context) => Boolean(context?.senatorProfile && context.senatorProfile.active_status === "active");
export const empty = (message) => `<p class="empty-state">${h(message)}</p>`;
const header = (title, copy = "") => `<div class="page-header"><p class="eyebrow">ASG Senate</p><h1 class="page-title">${h(title)}</h1>${copy ? `<p class="page-copy">${h(copy)}</p>` : ""}</div>`;
const card = (title, body) => `<section class="card pilot-card"><div class="card-header"><h2 class="card-title">${h(title)}</h2></div>${body}</section>`;
const options = (values, selected = "") => `<option value="">Select…</option>${values.map(([value, label]) => `<option value="${h(value)}" ${value === selected ? "selected" : ""}>${h(label)}</option>`).join("")}`;
const field = (name, label, { type = "text", value = "", required = true, choices, wide = false, min, max, pattern } = {}) => `<label class="form-field ${wide ? "form-field-wide" : ""}"><span class="field-label">${h(label)}${required ? " *" : ""}</span>${choices
  ? `<select class="select" name="${h(name)}" ${required ? "required" : ""}>${options(choices, value)}</select>`
  : type === "textarea" ? `<textarea class="textarea" name="${h(name)}" ${required ? "required" : ""} maxlength="20000">${h(value)}</textarea>`
    : `<input class="input" name="${h(name)}" type="${h(type)}" value="${h(value)}" ${required ? "required" : ""} ${min !== undefined ? `min="${min}"` : ""} ${max !== undefined ? `max="${max}"` : ""} ${pattern ? `pattern="${h(pattern)}" spellcheck="false"` : ""} ${type === "password" ? 'autocomplete="new-password" minlength="12"' : 'maxlength="4000"'}>`}</label>`;
const check = (name, label) => `<label class="check-field form-field-wide"><input type="checkbox" name="${name}" required><span>${h(label)}</span></label>`;
const form = (command, title, fields, { bill, button = title, requestId = "" } = {}) => card(title, `<form class="form-grid" data-command="${h(command)}" ${bill ? `data-bill-id="${h(bill.id)}" data-version="${h(bill.version)}"` : ""} ${requestId ? `data-request-id="${h(requestId)}"` : ""}>${fields}<div class="form-actions"><button class="primary-button" type="submit">${h(button)}</button><p class="form-message" data-form-message role="status" aria-live="polite"></p></div></form>`);
const committeeOptions = (context) => (context.committees || []).filter((item) => item.is_active !== false).map((item) => [item.id, item.name]);
const meetingOptions = (context) => (context.meetings || []).filter((item) => item.status === "Scheduled").map((item) => [item.id, `${item.title} · ${date(item.meeting_date)}`]);
const meetingFields = (context) => field("meetingId", "Senate meeting", { choices: meetingOptions(context) }) + field("section", "Agenda section", { value: "New Business", choices: [["Old Business", "Old Business"], ["New Business", "New Business"]] });
const documentLink = (url, label) => url && safeHref(url) !== "#" ? `<a href="${safeHref(url)}" target="_blank" rel="noopener noreferrer">${h(label)}</a>` : "Document link unavailable";
const text = (value) => `<p class="pilot-prose">${h(value || "Not recorded")}</p>`;
export function date(value) {
  if (!value) return "Not set";
  const parsed = new Date(value);
  return Number.isNaN(parsed.valueOf()) ? "Not set" : parsed.toLocaleString("en-US", { timeZone: "America/Chicago", dateStyle: "medium", timeStyle: "short" });
}

export function renderPilotLayout(body, context, hash = "#/public") {
  const internal = Boolean(context?.user) && !hash.startsWith("#/public");
  const nav = [
    ...(internal ? [["dashboard", "Dashboard", "#/dashboard"], ["gavel", "Legislation", "#/legislation"], ["groups", "Committees", "#/committees"], ["event", "Meetings", "#/meetings"],
      ...(roles(context, "Chair of Senate", "Pro Tempore", "Admin") ? [["fact_check", "Review Queue", "#/review"]] : []),
      ...(activeSenator(context) ? [["person_check", "Confirm Assigned Committee", "#/onboarding"]] : []),
      ...(roles(context, "Admin") ? [["settings", "Committee Corrections", "#/admin"]] : [])] : []),
    ...(internal ? [['how_to_vote', 'Senate Voting', '#/voting']] : []),
    ["account_balance", "Public Legislation", "#/public"], ["event", "Public Agendas", "#/public/meetings"], ['how_to_vote', 'Public Voting Records', '#/public/voting'],
  ];
  return `<a class="skip-link" href="#main-content">Skip to main content</a><div class="portal-shell pilot-shell">
    <button class="sidebar-overlay" type="button" data-nav="close" aria-label="Close navigation" tabindex="-1"></button>
    <aside class="sidebar" id="primary-sidebar" aria-label="Primary navigation"><div class="sidebar-brand"><span class="seal">${icon("account_balance")}</span><div><p class="brand-title">ASG Senate</p><p class="eyebrow">Legislative Portal</p></div></div>
    <nav class="side-nav">${nav.map(([symbol, label, href]) => `<a class="side-nav-link ${hash === href ? "active" : ""}" href="${href}" ${hash === href ? 'aria-current="page"' : ""}>${icon(symbol)}<span>${label}</span></a>`).join("")}</nav>
    ${internal && activeSenator(context) ? `<a class="sidebar-cta" href="#/legislation/new">${icon("add")} Propose Legislation</a>` : ""}</aside>
    <div class="content-shell"><header class="topbar"><div class="topbar-title"><button class="icon-button mobile-menu" type="button" data-nav="toggle" aria-controls="primary-sidebar" aria-expanded="false" aria-label="Open navigation">${icon("menu")}</button><span>Senate Governance Portal</span></div>
    <div class="topbar-actions">${context?.user ? `<span class="pilot-identity">${h(context.user.display_name)} · ${h(context.user.role)}</span>${!internal ? '<a href="#/dashboard">Workspace</a>' : ""}<button class="secondary-button" data-logout>Sign out</button>` : '<a class="topbar-public-link" href="#/login">Pilot sign in</a>'}</div></header>
    <main class="main" id="main-content" tabindex="-1"><p class="pilot-mode" role="note">Controlled pilot · Senate workflow and ordinary roll-call voting</p><div data-page-message role="status" aria-live="polite"></div>${body}</main>
    <footer class="site-footer">University of Arkansas Associated Student Government · All meeting times shown in Central Time</footer></div></div>`;
}

export function renderLogin(message = "") {
  return header("Pilot sign in", "Access is by invitation from the Senate portal maintainer.") + (message ? empty(message) : "") + form("login", "Sign in", `<label class="form-field"><span class="field-label">Email *</span><input class="input" name="email" type="email" autocomplete="username" required></label><label class="form-field"><span class="field-label">Password *</span><input class="input" name="password" type="password" autocomplete="current-password" required></label>`) + `<p class="card-copy">Your session survives page refreshes while this browser session remains open. Sign out when finished. To activate your invitation or reset a password, ask the maintainer for a new link.</p>`;
}

export function renderPasswordSetup() {
  return header("Set your pilot password", "Complete your invitation or recovery using a password of at least 12 characters.") + form("password", "Save password", field("password", "New password", { type: "password" }) + field("confirmPassword", "Confirm password", { type: "password" }));
}

export function renderBillList(bills, { publicMode = false, title = "Legislation", query = "" } = {}) {
  const selected = bills.filter((bill) => `${bill.title} ${bill.bill_number || ""} ${bill.status}`.toLowerCase().includes(query.toLowerCase()));
  return header(title, publicMode ? "Accepted public reading copies and legislative progress." : "Track authorized legislation through filing, readings, and committee review.") + `<label class="form-field pilot-search"><span class="field-label">Search legislation</span><input class="input" name="billSearch" type="search" value="${h(query)}" placeholder="Title, number, or status"></label>` + (!selected.length ? empty(bills.length ? "No legislation matches your search." : publicMode ? "No accepted legislation has been posted." : "No legislation is available to your account.") : `<section class="card"><div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">Legislation</th><th scope="col">Status</th><th scope="col">Session</th></tr></thead><tbody>${selected.map((bill) => `<tr><td><a href="#/${publicMode ? "public/bills" : "legislation"}/${h(bill.id)}"><strong>${h(bill.title)}</strong></a><br><span class="field-help">${h(bill.bill_number || "Number assigned on acceptance")}</span></td><td><span class="chip">${h(bill.status)}</span></td><td>${h(bill.session)}</td></tr>`).join("")}</tbody></table></div></section>`);
}

export function renderDashboard(context, bills) {
  return header("Senate workspace", `Welcome, ${context.user.display_name}.`) + `<div class="pilot-grid">${card("Legislation", `<p>${bills.length} records available to your account.</p><p><a href="#/legislation">View legislation</a></p>`)}${card("Upcoming meetings", `<p>${meetingOptions(context).length} scheduled Senate meetings.</p><p><a href="#/meetings">View meeting agendas</a></p>`)}</div>` + (activeSenator(context) ? card("Assigned committee", `<p>${h(context.committees?.find((committee) => committee.id === context.membership?.committee_id)?.name || "Assignment not yet confirmed")}</p><p><a href="#/onboarding">Confirm Assigned Committee</a></p>`) : "") + empty("Ordinary legislative roll calls are available in Senate Voting. Officers record attendance before opening a vote.");
}

export function renderOnboarding(context) {
  if (!activeSenator(context)) return header("Confirm Assigned Committee") + empty("An active Senator profile is required. Contact the portal maintainer.");
  return header("Confirm Assigned Committee", "Confirm the committee you have already been assigned to.") + card("Your Senate profile", `<p>${h(context.user.display_name)} · ${h(context.senatorProfile.constituency)} · ${h(context.senatorProfile.term)}</p><p>Confirmation: ${h(context.membership?.confirmation_status || "Not confirmed")}</p>`) + (context.membership ? empty(`Assigned committee: ${context.committees?.find((committee) => committee.id === context.membership.committee_id)?.name || "Recorded"}. Ask an administrator if this assignment needs correction.`) : committeeOptions(context).length ? form("confirm-committee", "Confirm Assigned Committee", field("committeeId", "Assigned committee", { choices: committeeOptions(context) })) : empty("No committee assignment options are available. Contact the portal maintainer."));
}

function revisionFields(revision = {}, resubmit = false) {
  return field("plainEnglishSummary", "Plain-English summary", { type: "textarea", value: revision.plain_english_summary, wide: true }) + field("documentUrl", "Draft document link (HTTPS)", { type: "url", value: revision.document_url, wide: true }) + (resubmit ? field("changeSummary", "Revision summary and response to Chair notes", { type: "textarea", wide: true }) : "") + field("notesToReviewers", "Notes to the Pro Tempore and Chair", { type: "textarea", required: false, wide: true }) + check("numberedLinesConfirmed", "The draft includes numbered lines.") + check("citationsConfirmed", "Required citations and supporting materials are included.") + check("undergraduateScopeConfirmed", "The proposal is within ASG's undergraduate jurisdiction.");
}

export function renderSubmission(context, requestId) {
  if (!activeSenator(context) || !context.senatorProfile.voting_eligible) return header("Submit legislation") + empty("An active eligible Senator profile is required to submit legislation.");
  const sponsors = (context.users || []).filter((user) => user.senator_profile_id && user.senator_profile_id !== context.senatorProfile.id && user.is_active && user.voting_eligible).map((user) => [user.senator_profile_id, user.display_name]);
  return header("Propose legislation", "Submitted drafts are received and filed by the Pro Tempore. The Chair of Senate then accepts for First Reading or returns for revision.") + (sponsors.length ? form("submit", "Submit a draft", field("title", "Title", { wide: true }) + field("billType", "Legislation type", { choices: [["Bill", "Bill"], ["Resolution", "Resolution"], ["Amendment", "Amendment"]] }) + field("sponsorSenatorProfileId", "Different current Senator sponsor", { choices: sponsors }) + `<p class="field-help form-field-wide">You are recorded as the Senator author. Bill numbering follows Chair acceptance; committee referral follows First Reading.</p>` + field("submissionMethod", "Submission method", { choices: [["Online platform", "Online platform"], ["Email to Chair Pro Tempore", "Email to Chair Pro Tempore"]] }) + revisionFields(), { requestId, button: "Submit for Pro Tempore filing" }) : empty("A different active Senator sponsor is required. Ask the maintainer to verify the enrolled Senate roster."));
}

export function renderBillActions(detail, context) {
  const { bill, currentRevision, reports = [], authors = [] } = detail;
  const action = (command, title, fields = "") => form(command, title, fields, { bill });
  let body = "";
  if (roles(context, "Pro Tempore") && ["Draft Submitted", "Resubmitted"].includes(bill.status)) body += action("file", "File for Chair review");
  if (roles(context, "Chair of Senate")) {
    if (bill.status === "Under Chair Review") body += action("accept-first-reading", "Accept for First Reading", field("publicDocumentUrl", "Frozen public reading copy link", { type: "url", wide: true }) + field("publicDocumentSha256", "Public document SHA-256 checksum", { pattern: "[a-fA-F0-9]{64}", wide: true }) + `<p class="field-help form-field-wide">Ask the maintainer to prepare a versioned, read-only public document archive and its 64-character SHA-256 checksum. Use a different URL from the private working draft. Acceptance records the supplied checksum and posts that copy; the portal does not fetch or verify the document bytes.</p>`) + action("reject", "Return for revision", field("reason", "Required revision notes", { type: "textarea", wide: true })) + action("defer", "Defer Chair decision", field("reason", "Deferral reason", { type: "textarea", wide: true }));
    if (bill.status === "Accepted for First Reading") body += action("schedule-first-reading", "Schedule First Reading", meetingFields(context));
    if (bill.status === "Scheduled for First Reading") body += action("complete-first-reading", "Mark First Reading complete", `<p class="field-help form-field-wide">Confirm that the scheduled First Reading has occurred. No committee report is required.</p>`);
    if (bill.status === "First Reading Completed") body += action("refer-committee", "Refer to standing committee", field("committeeId", "Standing committee", { choices: committeeOptions(context) }));
    if (bill.status === "Committee Report Submitted") body += action("schedule-second-reading-vote", "Schedule Second Reading / Vote", meetingFields(context) + field("committeeReportId", "Final committee report", { value: bill.committee_report_id, choices: reports.filter((report) => report.recommendation !== "Hold").map((report) => [report.id, `${report.recommendation} · ${date(report.submitted_at)}`]) }) + field("motionText", "Exact motion text", { type: "textarea", wide: true }) + `<p class="field-help form-field-wide">Creates agenda placement and a pending vote-session shell. Voting remains closed.</p>`);
  }
  if (bill.status === "Rejected for Revision" && activeSenator(context) && authors.some((author) => author.senator_profile_id === context.senatorProfile.id)) body += action("resubmit", "Resubmit revised draft", revisionFields(currentRevision, true));
  const chaired = context.committees?.some((committee) => committee.id === bill.assigned_committee_id && committee.chair_senator_profile_id === context.senatorProfile?.id);
  if (bill.status === "Committee Report Pending" && activeSenator(context) && chaired) body += renderReportForm(bill, context);
  return body;
}

function renderReportForm(bill, context) {
  return form("committee-report", "Submit committee report", field("recommendation", "Recommendation", { choices: [["Pass", "Pass"], ["Pass with Amendments", "Pass with Amendments"], ["Do Not Pass", "Do Not Pass"], ["Hold", "Hold"]] }) + field("isUnanimous", "Unanimous recommendation", { choices: [["true", "Yes"], ["false", "No"]] }) + field("considerationSummary", "Committee consideration summary", { type: "textarea", wide: true }) + field("rationale", "Rationale", { type: "textarea", wide: true }) + field("amendmentsSummary", "Amendments summary (write None if none)", { type: "textarea", wide: true }) + field("committeeYesCount", "Committee Yes count", { type: "number", min: 0 }) + field("committeeNoCount", "Committee No count", { type: "number", min: 0 }) + field("committeeAbstainCount", "Committee Abstain count", { type: "number", min: 0 }) + field("majorityReport", "Written majority report", { type: "textarea", wide: true }) + `<div class="form-field-wide" data-minority-fields>${field("minorityReport", "Written minority report (required when non-unanimous)", { type: "textarea", required: false, wide: true })}</div><div class="form-field-wide pilot-form-stack" data-hold-fields hidden>${field("holdReason", "Hold reason", { type: "textarea", required: false, wide: true })}${field("holdRequiredAction", "Required follow-up action", { type: "textarea", required: false, wide: true })}${field("reportAgainByMeetingId", "Senate meeting to report again by", { choices: meetingOptions(context), required: false })}<p class="field-help">A Hold remains pending and does not permit Second Reading scheduling.</p></div>`, { bill });
}

export function renderBillDetail(detail, context, publicMode = false) {
  const { bill } = detail;
  const revision = publicMode ? detail.acceptedRevision : detail.currentRevision;
  const authorNames = (detail.authors || []).map((author) => `${author.first_name || ""} ${author.last_name || ""}`.trim()).filter(Boolean).join(", ");
  const sponsor = publicMode ? bill.sponsor_name : context.users?.find((user) => user.senator_profile_id === bill.sponsor_senator_profile_id)?.display_name;
  const committee = publicMode ? bill.committee_name : context.committees?.find((item) => item.id === bill.assigned_committee_id)?.name;
  let body = header(bill.title, `${bill.bill_number || "Number pending acceptance"} · ${bill.session} · ${bill.status}`) + card("Legislation details", `<dl class="details-grid"><div><dt class="field-label">Senator authors</dt><dd>${h(authorNames || "Recorded in the legislation")}</dd></div><div><dt class="field-label">Senator sponsor</dt><dd>${h(sponsor || "Recorded in the legislation")}</dd></div><div><dt class="field-label">Committee</dt><dd>${h(committee || "Not yet referred")}</dd></div><div><dt class="field-label">Public posting</dt><dd>${h(date(bill.public_posted_at))}</dd></div></dl>${!publicMode && bill.accepted_document_url ? `<p>${documentLink(bill.accepted_document_url, "Open accepted public reading copy")}</p>` : ""}`) + card(publicMode ? "Accepted public reading copy" : "Current revision", `<p>${documentLink(revision?.document_url, `Open revision ${revision?.revision_number || ""}`)}</p>${text(revision?.plain_english_summary)}`);
  const documentHash = publicMode ? bill.document_sha256 : bill.accepted_document_sha256;
  if (documentHash) body += `<p class="field-help pilot-prose">Accepted document SHA-256: ${h(documentHash)}</p>`;
  if (publicMode) return body + `<p class="field-help">Posted ${h(date(bill.public_posted_at))}. Certified voting records are available in <a href="#/public/voting">Public Voting Records</a>.</p>`;
  body += renderBillActions(detail, context);
  body += card("Committee reports", (detail.reports || []).length ? detail.reports.map((report) => `<article class="pilot-record"><h3>${h(report.recommendation)} · ${h(date(report.submitted_at))}</h3>${text(report.consideration_summary)}${text(report.rationale)}${report.recommendation === "Hold" ? text(`Hold reason: ${report.hold_reason}\nRequired action: ${report.hold_required_action}\nReport again by: ${context.meetings?.find((meeting) => meeting.id === report.report_again_by_meeting_id)?.title || "Recorded meeting"}`) : ""}<details><summary>Full committee report</summary><p>Committee vote: ${h(report.committee_yes_count)} Yes · ${h(report.committee_no_count)} No · ${h(report.committee_abstain_count)} Abstain</p><h4>Majority report</h4>${text(report.majority_report)}<h4>Minority report</h4>${text(report.minority_report)}<h4>Amendments</h4>${text(report.amendments_summary)}</details></article>`).join("") : empty("No committee report submitted. First Reading does not require one."));
  body += card("Revision history", (detail.revisions || []).map((item) => `<article class="pilot-record"><h3>Revision ${h(item.revision_number)}</h3><p>${documentLink(item.document_url, "Open document")} · ${h(date(item.created_at))}</p>${text(item.change_summary || item.plain_english_summary)}${item.notes_to_reviewers ? text(`Reviewer notes: ${item.notes_to_reviewers}`) : ""}</article>`).join(""));
  body += card("Audited status history", (detail.timeline || []).length ? `<ol class="pilot-timeline">${detail.timeline.map((event) => `<li><strong>${h(event.to_status)}</strong> · ${h(date(event.created_at))}${text(event.reason || event.notes || "Recorded transition")}</li>`).join("")}</ol>` : empty("No status events available."));
  return body;
}

export function renderCommittees(context) {
  return header("Standing committees", "Senators confirm the committee they have already been assigned to.") + `<div class="pilot-grid">${(context.committees || []).map((committee) => card(committee.name, text(committee.description) + `<p>Chair: ${h(context.users?.find((user) => user.senator_profile_id === committee.chair_senator_profile_id)?.display_name || "Not recorded")}</p>`)).join("")}</div>`;
}

const agendaOrder = ["Call to Order", "Pledge of Allegiance", "Moment of Silence", "Roll Call", "Approval of Minutes", "Officer Reports", "Special Reports and Presentations", "Announcements", "Nominations, Elections, and Appointments", "Public Comment", "Old Business", "New Business", "Adjournment"];
export function renderMeetings(context, id, publicMode = false) {
  if (id) {
    const meeting = context.meetings?.find((item) => item.id === id);
    if (!meeting) return header("Meeting unavailable") + empty("This meeting was not found. Refresh to check current meetings.");
    const items = (context.agendaItems || []).filter((item) => item.meeting_id === id);
    return header(meeting.title, `${date(meeting.meeting_date)} · ${meeting.location}`) + card("Regular meeting agenda", `<p>Preliminary: ${h(date(meeting.preliminary_agenda_published_at))}<br>Official: ${h(date(meeting.official_agenda_published_at))}</p><ol class="pilot-timeline">${agendaOrder.map((section) => `<li><strong>${section}</strong>${items.filter((item) => item.section === section).sort((a, b) => a.order_index - b.order_index).map((item) => `<p><a href="#/${publicMode ? "public/bills" : "legislation"}/${h(item.bill_id)}">${h(item.item_type)}</a> · ${h(item.motion_text || "Reading")}</p>`).join("")}</li>`).join("")}</ol>`) + (roles(context, "Chair of Senate") ? form("publish-agenda", "Publish meeting agenda", `<input type="hidden" name="meetingId" value="${h(meeting.id)}"><input type="hidden" name="expectedVersion" value="${h(meeting.version)}">${field("publicationType", "Publication", { choices: [["preliminary", "Preliminary agenda"], ["official", "Official agenda"]] })}<p class="field-help form-field-wide">Verify the agenda before publishing. The official agenda must be published at least 12 hours before the meeting.</p>`) : "");
  }
  return header("Senate meetings", "First and Second Readings appear within Old Business or New Business.") + ((context.meetings || []).length ? `<div class="pilot-grid">${context.meetings.map((meeting) => card(meeting.title, `<p>${h(date(meeting.meeting_date))} · ${h(meeting.location)}</p><p><a href="#/${publicMode ? "public/meetings" : "meetings"}/${h(meeting.id)}/agenda">View agenda</a></p>`)).join("")}</div>` : empty("No Senate meetings have been created.")) + (roles(context, "Chair of Senate") ? form("create-meeting", "Create Senate meeting", field("title", "Meeting title") + field("meetingDate", "Date/time with Central offset (e.g. 2026-09-17T18:00:00-05:00)") + field("location", "Location", { wide: true })) : "");
}

export function renderAdmin(context) {
  if (!roles(context, "Admin")) return header("Access restricted") + empty("An administrator account is required for committee corrections.");
  const senators = (context.users || []).filter((user) => user.senator_profile_id).map((user) => [user.senator_profile_id, user.display_name]);
  return header("Committee corrections", "Corrections require a reason and create an immutable audit record.") + form("correct-membership", "Correct assigned committee", field("senatorProfileId", "Senator", { choices: senators }) + field("committeeId", "Correct assigned committee", { choices: committeeOptions(context) }) + field("reason", "Correction reason", { type: "textarea", wide: true }));
}
