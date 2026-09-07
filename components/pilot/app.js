import {
  empty, renderPilotLayout, renderLogin, renderPasswordSetup, renderDashboard,
  renderBillList, renderSubmission, renderBillDetail, renderOnboarding,
  renderCommittees, renderMeetings, renderAdmin,
} from "./views.js";
import { renderVoting, startVotePolling } from './voting.js';

export function commandPayload(form, FormDataImpl = FormData) {
  const payload = Object.fromEntries(new FormDataImpl(form));
  if (form.dataset.version !== undefined) payload.expectedVersion = Number(form.dataset.version);
  if (form.dataset.requestId) payload.requestId = form.dataset.requestId;
  for (const key of ["citationsConfirmed", "numberedLinesConfirmed", "undergraduateScopeConfirmed"]) {
    if (form.elements.namedItem(key)) payload[key] = payload[key] === "on";
  }
  for (const key of ["committeeYesCount", "committeeNoCount", "committeeAbstainCount", "expectedVersion"]) {
    if (key in payload) payload[key] = Number(payload[key]);
  }
  if ("isUnanimous" in payload) payload.isUnanimous = payload.isUnanimous === "true";
  if (form.dataset.command === 'attendance') payload.presentProfileIds = new FormDataImpl(form).getAll('presentProfileIds');
  for (const key of ['expectedBallotVersion','timerSeconds']) if (key in payload) payload[key] = Number(payload[key]);
  return payload;
}

export async function startPilot(root, client, { inviteSession = null } = {}) {
  let context = null;
  let routeGeneration = 0;
  let passwordSetup = Boolean(inviteSession?.token);
  let query = "";
  let mutationPending = false;
  let pageNotice = null;
  const submissionId = crypto.randomUUID();
  let nextSubmissionId = submissionId;
  let stopPolling = () => {};
  try {
    if (passwordSetup) await client.activateInvite(inviteSession);
    else await client.restoreSession();
  } catch (error) { passwordSetup = false; inviteSession = { error: error.message }; }

  function paint(body, hash = window.location.hash || "#/public") {
    root.innerHTML = renderPilotLayout(body, context, hash);
    if (pageNotice?.hash === hash) showMessage(pageNotice.text);
    bind();
  }

  function showMessage(text) {
    const target = root.querySelector("[data-page-message]");
    if (target) { target.textContent = text; target.className = "empty-state"; }
  }

  function message(text) {
    pageNotice = { text, hash: window.location.hash };
    showMessage(text);
  }

  async function render() {
    stopPolling();
    const generation = ++routeGeneration;
    const hash = window.location.hash || (client.signedIn ? "#/dashboard" : "#/public");
    const parts = hash.replace(/^#\//, "").split("/");
    const publicMode = parts[0] === "public";
    if (passwordSetup) { paint(renderPasswordSetup()); return; }
    if (inviteSession?.error) { paint(renderLogin(inviteSession.error)); inviteSession = null; return; }
    if (parts[0] === "login" || (!publicMode && !client.signedIn)) { paint(renderLogin()); return; }
    paint('<p class="empty-state" role="status">Loading Senate records…</p>', hash);
    try {
      let body;
      if (publicMode) {
        const id = parts[1] === "bills" ? parts[2] : null;
        if (parts[1] === 'voting') {
          const data = await client.request('/api/public/voting', { authenticated: false });
          body = renderVoting(data, null, parts[2]);
        } else if (parts[1] === "meetings") {
          if (parts[2]) {
            const agenda = await client.request(`/api/public/meetings/${encodeURIComponent(parts[2])}/agenda`, { authenticated: false });
            body = renderMeetings({ meetings: [agenda.meeting], agendaItems: agenda.agendaItems }, parts[2], true);
          } else {
            const publicMeetings = await client.request("/api/public/meetings", { authenticated: false });
            body = renderMeetings({ meetings: publicMeetings.meetings }, null, true);
          }
        } else if (id) body = renderBillDetail(await client.request(`/api/public/bills/${encodeURIComponent(id)}`, { authenticated: false }), null, true);
        else body = renderBillList((await client.request("/api/public/bills", { authenticated: false })).bills, { publicMode: true, query, title: "Public legislation" });
      } else {
        const nextContext = await client.request("/api/me");
        if (generation !== routeGeneration) return;
        context = nextContext;
        switch (parts[0]) {
          case "dashboard": body = renderDashboard(context, (await client.request("/api/bills")).bills); break;
          case "legislation":
            if (parts[1] === "new") body = renderSubmission(context, nextSubmissionId);
            else if (parts[1]) body = renderBillDetail(await client.request(`/api/bills/${encodeURIComponent(parts[1])}`), context);
            else body = renderBillList((await client.request("/api/bills")).bills, { query });
            break;
          case "review": body = renderBillList((await client.request("/api/bills")).bills.filter((bill) => ["Draft Submitted", "Resubmitted", "Under Chair Review", "Accepted for First Reading", "Committee Report Submitted"].includes(bill.status)), { title: "Filing and Chair review", query }); break;
          case "onboarding": body = renderOnboarding(context); break;
          case "committees": body = renderCommittees(context); break;
          case "meetings": body = renderMeetings(context, parts[1]); break;
          case 'voting': body = renderVoting(await client.request('/api/voting'), context, parts[1]); break;
          case "admin": body = renderAdmin(context); break;
          default: body = empty("This page is not available in the pre-voting pilot. Use the navigation to continue.");
        }
      }
      if (generation !== routeGeneration) return;
      paint(body, hash);
      if (parts[0] === 'voting' || (publicMode && parts[1] === 'voting')) {
        stopPolling = startVotePolling(root, client, { publicMode, context, selectedId: publicMode ? parts[2] : parts[1], bind, busy: () => mutationPending });
      }
    } catch (error) {
      if (generation !== routeGeneration) return;
      if (error.status === 401) {
        client.clearSession(); context = null;
        paint(renderLogin("Your session has expired. Sign in again to continue."));
      } else {
        paint(`${empty(error.message)}<button class="secondary-button" data-retry>Retry loading records</button>`);
      }
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (mutationPending) return;
    const form = event.currentTarget;
    const command = form.dataset.command;
    const payload = commandPayload(form);
    const status = form.querySelector("[data-form-message]");
    const button = form.querySelector('button[type="submit"]');
    const submittedRoute = window.location.hash;
    mutationPending = true; button.disabled = true;
    status.textContent = "Saving…"; status.dataset.tone = "";
    try {
      if (command === "login") {
        await client.login(payload.email, payload.password);
        form.elements.namedItem("password").value = "";
        // Verified server context is required before rendering internal identity.
        context = await client.request("/api/me");
        window.location.hash = "#/dashboard";
      } else if (command === "password") {
        if (payload.password !== payload.confirmPassword) throw new Error("Passwords must match.");
        await client.request("/api/auth/password", { method: "PUT", body: { password: payload.password } });
        form.reset(); passwordSetup = false; inviteSession = null;
        context = await client.request("/api/me");
        window.location.hash = "#/dashboard";
      } else {
        let path = "/api/bills";
        let method = "POST";
        if (form.dataset.billId) path = `/api/bills/${encodeURIComponent(form.dataset.billId)}/${command}`;
        else if (command === "confirm-committee") path = "/api/me/committee";
        else if (command === "create-meeting") path = "/api/meetings";
        else if (form.dataset.voteId) path = `/api/voting/${encodeURIComponent(form.dataset.voteId)}/${command}`;
        else if (command === 'attendance') path = `/api/meetings/${encodeURIComponent(payload.meetingId)}/attendance`;
        else if (command === "publish-agenda") path = `/api/meetings/${encodeURIComponent(payload.meetingId)}/publish-agenda`;
        else if (command === "correct-membership") {
          const membership = context.memberships?.find((item) => item.senator_profile_id === payload.senatorProfileId);
          if (membership) payload.expectedVersion = membership.version;
          path = membership ? `/api/admin/committee-memberships/${encodeURIComponent(membership.id)}` : "/api/admin/committee-memberships";
          method = membership ? "PATCH" : "POST";
        }
        const result = await client.request(path, { method, body: payload });
        if (command === "submit") nextSubmissionId = crypto.randomUUID();
        // Navigating while a save completes must not redirect the new page.
        if (window.location.hash !== submittedRoute) return;
        const destination = result.bill?.id ? `#/legislation/${result.bill.id}` : window.location.hash;
        // Both the explicit refresh and queued hashchange render this notice.
        pageNotice = { text: "Saved to Senate records.", hash: destination };
        if (result.bill?.id) window.location.hash = destination;
        await render();
      }
      if (command === "login" || command === "password") await render();
    } catch (error) {
      if (error.status === 401 && command !== "login") {
        client.clearSession(); context = null; passwordSetup = false;
        paint(renderLogin("Your session is no longer valid. Sign in or request a new invitation."));
      } else if (form.isConnected) {
        status.dataset.tone = "error";
        status.textContent = `${error.message}${error.status === 409 ? " Refresh the record before applying another change." : ""}`;
        if (error.status === 409 || !error.status) {
          const retry = document.createElement("button");
          retry.type = "button"; retry.className = "secondary-button"; retry.textContent = "Refresh record";
          retry.addEventListener("click", () => render()); status.append(" ", retry);
        }
      }
    } finally {
      mutationPending = false;
      if (button.isConnected) button.disabled = false;
    }
  }

  function bind(formsOnly = false) {
    root.querySelectorAll("[data-command]").forEach((form) => {
      if (form.dataset.bound) return;
      form.dataset.bound = 'true';
      form.addEventListener("submit", submit);
      form.addEventListener('input', () => { form.dataset.dirty = 'true'; });
      form.querySelector('[data-correction-profile]')?.addEventListener('change', event => {
        form.elements.namedItem('expectedBallotVersion').value = event.target.selectedOptions[0]?.dataset.ballotVersion || '';
      });
    });
    if (formsOnly) return;
    root.querySelector("[data-retry]")?.addEventListener("click", render);
    root.querySelector("[data-logout]")?.addEventListener("click", async () => {
      const pending = client.logout();
      context = null; passwordSetup = false; ++routeGeneration;
      window.location.hash = "#/login"; paint(renderLogin());
      try { await pending; } catch { message("Signed out in this tab. Server session revocation could not be confirmed."); }
    });
    root.querySelectorAll("[data-nav]").forEach((button) => button.addEventListener("click", () => {
      const shell = root.querySelector(".pilot-shell");
      shell.classList.toggle("pilot-nav-open", button.dataset.nav === "toggle" && !shell.classList.contains("pilot-nav-open"));
      root.querySelector('[data-nav="toggle"]')?.setAttribute("aria-expanded", String(shell.classList.contains("pilot-nav-open")));
    }));
    root.querySelector('[name="billSearch"]')?.addEventListener("change", (event) => { query = event.target.value; render(); });
    const report = root.querySelector('[data-command="committee-report"]');
    if (report) {
      const update = () => {
        const hold = report.elements.namedItem("recommendation").value === "Hold";
        const minority = report.elements.namedItem("isUnanimous").value === "false";
        report.querySelector("[data-hold-fields]").hidden = !hold;
        report.querySelectorAll("[data-hold-fields] input, [data-hold-fields] textarea, [data-hold-fields] select").forEach((field) => { field.required = hold; field.disabled = !hold; });
        report.elements.namedItem("minorityReport").required = minority;
      };
      report.addEventListener("change", update); update();
    }
  }

  window.addEventListener("hashchange", () => {
    const focusPage = () => {
      root.querySelector("#main-content")?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    };
    if (window.location.hash === "#main-content") { focusPage(); return; }
    if (pageNotice?.hash !== window.location.hash) pageNotice = null;
    query = ""; render().then(focusPage);
  });
  await render();
}
