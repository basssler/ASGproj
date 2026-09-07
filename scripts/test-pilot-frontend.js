import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createApiClient, detectPortalMode, takeInviteSession } from "../lib/api-client.js";
import { commandPayload, startPilot } from "../components/pilot/app.js";
import { renderPilotLayout, renderBillActions, renderBillDetail, renderOnboarding, renderSubmission, renderMeetings } from "../components/pilot/views.js";

const response = (status, value) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
const profile = { id: "senator-1", active_status: "active", voting_eligible: true, term: "2026-2027" };
const context = (role = "Senator") => ({ user: { id: "user-1", role, display_name: "A Senator" }, senatorProfile: profile, committees: [{ id: "committee-1", name: "Academic Affairs", chair_senator_profile_id: profile.id }], meetings: [{ id: "meeting-1", title: "Senate meeting", meeting_date: "2026-12-01T18:00:00-06:00", status: "Scheduled", version: 2 }], users: [{ id: "sponsor-user", senator_profile_id: "senator-2", is_active: true, voting_eligible: true, display_name: "Another Senator" }] });
const detail = (status) => ({ bill: { id: "bill-1", status, version: 3, title: "Bill <title>", session: "2026-2027", assigned_committee_id: "committee-1" }, currentRevision: { document_url: "https://example.org/private", plain_english_summary: "Private summary" }, authors: [{ senator_profile_id: profile.id }], reports: [], timeline: [], revisions: [] });

test("only explicit modes select a portal; missing config and failed pilot never select demo", async () => {
  for (const [status, payload, expected] of [[200, { mode: "pilot" }, "pilot"], [200, { mode: "demo" }, "demo"]]) {
    assert.equal(await detectPortalMode(createApiClient({ fetchImpl: async () => response(status, payload) })), expected);
  }
  await assert.rejects(detectPortalMode(createApiClient({ fetchImpl: async () => response(404, { error: "Not found" }) })), /Not found/);
  await assert.rejects(detectPortalMode(createApiClient({ fetchImpl: async () => response(503, { error: "Database unavailable" }) })), /Database unavailable/);
  await assert.rejects(detectPortalMode(createApiClient({ fetchImpl: async () => { throw new Error("offline"); } })), /could not reach/);
  await assert.rejects(detectPortalMode(createApiClient({ fetchImpl: async () => response(200, {}) })), /mode is not configured/);
});

test("cookie-only login stays same-origin and logout clears local session state", async () => {
  const calls = [];
  const client = createApiClient({ fetchImpl: async (path, options) => {
    calls.push({ path, options });
    return response(200, path.endsWith("login") ? { access_token: "session-token", user: { id: "verified-user" } } : { ok: true });
  } });
  await client.login("senator@example.org", "test password");
  await client.request("/api/me");
  await client.request("/api/public/bills", { authenticated: false });
  assert.equal(calls[0].options.headers.Authorization, undefined);
  assert.equal(calls[1].options.headers.Authorization, undefined);
  assert.equal(calls[2].options.headers.Authorization, undefined);
  assert.equal(calls[1].options.credentials, "same-origin");
  assert.equal(calls[1].options.redirect, "error");
  await assert.rejects(client.request("https://example.org/api/me"), /same-origin/);
  await client.logout();
  assert.equal(client.signedIn, false);
  assert.equal(calls.at(-1).options.headers.Authorization, undefined);
});

test("failed login never establishes identity and failed mutations are not automatically retried", async () => {
  const denied = createApiClient({ fetchImpl: async () => response(401, { error: "Invalid credentials" }) });
  await assert.rejects(denied.login("no@example.org", "bad"), /Invalid credentials/);
  assert.equal(denied.signedIn, false);
  let count = 0;
  const offline = createApiClient({ fetchImpl: async () => { count++; throw new Error("lost connection"); } });
  await assert.rejects(offline.request("/api/bills/bill-1/file", { method: "POST", body: { expectedVersion: 1 } }), /server may have saved/);
  assert.equal(count, 1);
});

test("invite/recovery links are immediately scrubbed; refresh tokens are never retained", () => {
  const replacements = [];
  const location = { hash: "#access_token=temporary&refresh_token=discard&type=invite", pathname: "/", search: "" };
  assert.deepEqual(takeInviteSession(location, { replaceState: (...args) => replacements.push(args) }), { token: "temporary", refreshToken: 'discard' });
  assert.equal(replacements[0][2], "/");
  assert.ok(takeInviteSession({ ...location, hash: "#access_token=temporary&type=signup" }, { replaceState() {} }).error);
  assert.equal(takeInviteSession({ ...location, hash: "#/legislation" }, {}), null);
});

test("pilot navigation has no role switcher, ballot controls, or final-publication route", () => {
  for (const role of ["Senator", "Pro Tempore", "Chair of Senate", "Committee Chair", "Admin"]) {
    const html = renderPilotLayout("Pilot content", context(role), "#/dashboard");
    assert.match(html, /Controlled pilot/);
    assert.doesNotMatch(html, /switch-user|Preview as|cast-vote|publish-public-record/);
    assert.match(html, /Public legislation|Public Legislation/);
  }
});

test("filing and Chair decisions stay separate in pilot action views", () => {
  assert.match(renderBillActions(detail("Draft Submitted"), context("Pro Tempore")), /data-command="file"/);
  assert.doesNotMatch(renderBillActions(detail("Draft Submitted"), context("Senator")), /data-command=/);
  const review = detail("Under Chair Review");
  assert.doesNotMatch(renderBillActions(review, context("Pro Tempore")), /accept-first-reading|data-command="reject"/);
  const chairHtml = renderBillActions(review, context("Chair of Senate"));
  assert.match(chairHtml, /name="publicDocumentUrl"/);
  assert.match(chairHtml, /name="publicDocumentSha256"/);
  assert.match(chairHtml, /pattern="\[a-fA-F0-9\]\{64\}"/);
  assert.match(chairHtml, /data-command="reject"/);
  assert.match(chairHtml, /data-command="defer"/);
  assert.match(chairHtml, /data-version="3"/);
});

test("First Reading completion is offered without a committee report; referral follows completion", () => {
  assert.match(renderBillActions(detail("Scheduled for First Reading"), context("Chair of Senate")), /complete-first-reading/);
  assert.doesNotMatch(renderBillActions(detail("Scheduled for First Reading"), context("Chair of Senate")), /refer-committee/);
  assert.match(renderBillActions(detail("First Reading Completed"), context("Chair of Senate")), /refer-committee/);
});

test("Holds remain pending and only assigned committee chairs see report controls", () => {
  const held = detail("Committee Report Pending");
  held.reports = [{ id: "hold-1", recommendation: "Hold" }];
  assert.doesNotMatch(renderBillActions(held, context("Chair of Senate")), /schedule-second-reading-vote/);
  assert.match(renderBillActions(held, context("Committee Chair")), /holdRequiredAction/);
  const otherCommittee = context("Committee Chair");
  otherCommittee.committees[0].chair_senator_profile_id = "someone-else";
  assert.doesNotMatch(renderBillActions(held, otherCommittee), /data-command="committee-report"/);
  const final = detail("Committee Report Submitted");
  final.reports = [{ id: "hold-1", recommendation: "Hold" }, { id: "final-1", recommendation: "Do Not Pass" }];
  final.bill.committee_report_id = "final-1";
  const html = renderBillActions(final, context("Chair of Senate"));
  assert.match(html, /schedule-second-reading-vote/);
  assert.match(html, /value="final-1"/);
  assert.doesNotMatch(html, /value="hold-1"/);
});

test("public render reads accepted copy only and escapes all content", () => {
  const item = detail("Accepted for First Reading");
  item.acceptedRevision = { document_url: "https://example.org/accepted", plain_english_summary: "Public <summary>" };
  item.revisions = [{ notes_to_reviewers: "PRIVATE REVIEW NOTE", document_url: "https://example.org/private" }];
  const html = renderBillDetail(item, null, true);
  assert.match(html, /https:\/\/example.org\/accepted/);
  assert.match(html, /Public &lt;summary&gt;/);
  assert.doesNotMatch(html, /PRIVATE REVIEW NOTE|https:\/\/example.org\/private|Private summary|data-command=/);
});

test("onboarding wording and already-confirmed correction path remain explicit", () => {
  const current = context();
  let html = renderOnboarding(current);
  assert.match(html, /Confirm Assigned Committee/);
  assert.match(html, /Confirm the committee you have already been assigned to\./);
  assert.match(html, /data-command="confirm-committee"/);
  current.membership = { id: "member-1", committee_id: "committee-1", confirmation_status: "confirmed" };
  html = renderOnboarding(current);
  assert.doesNotMatch(html, /data-command="confirm-committee"/);
  assert.match(html, /administrator/);
});

test("submission does not allow self-sponsorship or caller-controlled identity", () => {
  const current = context();
  current.users.push({ senator_profile_id: profile.id, is_active: true, voting_eligible: true, display_name: "Self" });
  const html = renderSubmission(current, "stable-request-id");
  assert.match(html, /data-request-id="stable-request-id"/);
  assert.match(html, /value="Online platform"/);
  assert.doesNotMatch(html, /value="senator-1"|name="actorId"|name="userId"|name="billNumber"|name="committeeId"/);
});

test("agenda uses adopted sections with readings as items and no live voting controls", () => {
  const current = context("Chair of Senate");
  current.agendaItems = [{ meeting_id: "meeting-1", bill_id: "bill-1", section: "New Business", item_type: "First Reading", order_index: 1 }];
  const html = renderMeetings(current, "meeting-1");
  assert.match(html, /Call to Order/);
  assert.match(html, /Old Business/);
  assert.match(html, /New Business/);
  assert.match(html, /First Reading/);
  assert.doesNotMatch(html, /open-vote|cast-vote|publish-public-record/);
  const publicHtml = renderMeetings({ meetings: current.meetings, agendaItems: current.agendaItems }, "meeting-1", true);
  assert.match(publicHtml, /#\/public\/bills\/bill-1/);
  assert.doesNotMatch(publicHtml, /data-command=|#\/legislation\//);
});

test("command payload preserves version/idempotency and typed report inputs", () => {
  const form = { dataset: { version: "7", requestId: "same-request" }, elements: { namedItem: () => true } };
  class FormDataFixture { *[Symbol.iterator]() { yield ["committeeYesCount", "2"]; yield ["committeeNoCount", "1"]; yield ["committeeAbstainCount", "0"]; yield ["isUnanimous", "false"]; yield ["citationsConfirmed", "on"]; } }
  const payload = commandPayload(form, FormDataFixture);
  assert.equal(payload.expectedVersion, 7);
  assert.equal(payload.requestId, "same-request");
  assert.equal(payload.committeeYesCount, 2);
  assert.equal(payload.isUnanimous, false);
  assert.equal(payload.citationsConfirmed, true);
  assert.equal(payload.numberedLinesConfirmed, false);
});

test("save acknowledgement survives queued route render and navigation focuses without hiding the mode banner", async () => {
  const previousWindow = globalThis.window;
  const previousFormData = globalThis.FormData;
  const listeners = {};
  const focusCalls = [];
  const scrollCalls = [];
  globalThis.window = { location: { hash: "#/legislation/new" }, addEventListener: (name, callback) => { listeners[name] = callback; }, scrollTo: (options) => scrollCalls.push(options) };
  globalThis.FormData = class { *[Symbol.iterator]() { yield ["title", "Persisted draft"]; } };
  let currentForm;
  let pageMessage;
  const root = {
    set innerHTML(html) {
      pageMessage = { textContent: "", className: "" };
      const command = html.match(/data-command="([^"]+)"/);
      const status = { textContent: "", dataset: {} };
      const button = { disabled: false, isConnected: false };
      currentForm = command ? {
        dataset: { command: command[1], requestId: "saved-request" },
        elements: { namedItem: () => null }, isConnected: true,
        querySelector: (selector) => selector === "[data-form-message]" ? status : selector === 'button[type="submit"]' ? button : null,
        addEventListener: (name, handler) => { currentForm[name] = handler; },
      } : null;
    },
    querySelector(selector) {
      if (selector === "[data-page-message]") return pageMessage;
      if (selector === "#main-content") return { focus: (options) => focusCalls.push(options) };
      return null;
    },
    querySelectorAll: (selector) => selector === "[data-command]" && currentForm ? [currentForm] : [],
  };
  const client = { signedIn: true, async restoreSession() { return true; }, async request(path, options) {
    if (path === "/api/me") return context();
    if (path === "/api/bills" && options?.method === "POST") return detail("Draft Submitted");
    if (path === "/api/bills/bill-1") return detail("Draft Submitted");
    throw new Error(`Unexpected fixture route: ${path}`);
  } };
  try {
    await startPilot(root, client);
    await currentForm.submit({ preventDefault() {}, currentTarget: currentForm });
    assert.equal(window.location.hash, "#/legislation/bill-1");
    assert.equal(pageMessage.textContent, "Saved to Senate records.");
    listeners.hashchange();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(pageMessage.textContent, "Saved to Senate records.");
    assert.deepEqual(focusCalls.at(-1), { preventScroll: true });
    assert.deepEqual(scrollCalls.at(-1), { top: 0, left: 0, behavior: "instant" });
    window.location.hash = "#/committees";
    listeners.hashchange();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(pageMessage.textContent, "");
  } finally {
    globalThis.window = previousWindow;
    globalThis.FormData = previousFormData;
  }
});

test("pilot import graph and token handling contain no demonstration dependency or persistent storage", async () => {
  const files = ["components/pilot/app.js", "components/pilot/views.js", "lib/api-client.js"];
  for (const file of files) {
    const source = await readFile(new URL(`../${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(source, /from\s+["'][^"']*(?:mock|current-user|components\/app)/);
    assert.doesNotMatch(source, /localStorage|sessionStorage|console\.log/);
  }
});
