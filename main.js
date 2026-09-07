import { createApiClient, detectPortalMode, takeInviteSession } from "./lib/api-client.js";
import { escapeHtml } from "./lib/html.js";

const root = document.querySelector("#app");
const inviteSession = takeInviteSession(window.location, window.history);
const client = createApiClient();

async function start() {
  root.innerHTML = '<main class="main"><p class="empty-state" role="status">Connecting to the Senate portal…</p></main>';
  try {
    const mode = await detectPortalMode(client);
    if (mode === "pilot") {
      const { startPilot } = await import("./components/pilot/app.js");
      await startPilot(root, client, { inviteSession });
    } else {
      const banner = document.createElement("div");
      banner.className = "demo-mode-banner";
      banner.textContent = "Demonstration mode · Sample data only · Changes here do not affect Senate pilot records";
      document.body.prepend(banner);
      await startDemonstration();
    }
  } catch (error) {
    root.innerHTML = `<main class="main"><h1 class="page-title">Portal unavailable</h1><p class="empty-state" role="alert">${escapeHtml(error.message)}</p><button class="secondary-button" id="retry-portal">Retry connection</button></main>`;
    document.querySelector("#retry-portal").addEventListener("click", start);
  }
}

async function startDemonstration() {
const [{ renderApp }, { getCurrentUserId, setCurrentUserId }, { bills }] = await Promise.all([
  import("./components/app.js"), import("./lib/current-user.js"), import("./lib/mock/bills.js"),
]);
let selectedBillId = bills[0]?.id || null;
let publicArchiveFilters = {
  query: "",
  result: "All",
  committeeId: "All",
  session: "All",
};

function boot() {
  renderApp(root, {
    currentUserId: getCurrentUserId(),
    selectedBillId,
    publicArchiveFilters,
    onUserChange(nextUserId) {
      setCurrentUserId(nextUserId);
      
      // Redirect to correct default route if current route is unauthorized
      const hash = window.location.hash;
      const isPublic = nextUserId === "user-public";
      if (isPublic) {
        if (hash !== "#/public" && !hash.startsWith("#/public/") && !hash.startsWith("#/voting/public-popout")) {
          window.location.hash = "#/public";
          return;
        }
      } else {
        if (hash === "#/public" || hash.startsWith("#/public/") || !hash) {
          window.location.hash = "#/dashboard";
          return;
        }
      }
      
      boot();
    },
    onCommitteeConfirmed() {
      boot();
    },
    onBillSelected(nextBillId) {
      selectedBillId = nextBillId;
      boot();
    },
    onPublicArchiveFilter(nextFilters) {
      publicArchiveFilters = nextFilters;
      boot();
    },
  });
}

// Listen to hash changes for client-side routing
window.addEventListener("hashchange", () => {
  boot();
  window.requestAnimationFrame(() => document.querySelector("#main-content")?.focus());
});

boot();
}

start();
