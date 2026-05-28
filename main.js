import { renderApp } from "./components/app.js";
import { getCurrentUserId, setCurrentUserId } from "./lib/current-user.js";
import { bills } from "./lib/mock/bills.js";

const root = document.querySelector("#app");
let selectedBillId = bills[0]?.id || null;
let publicArchiveFilters = {
  query: "",
  result: "All",
  committeeId: "All",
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
        if (!hash.startsWith("#/public/") && !hash.startsWith("#/voting/public-popout")) {
          window.location.hash = "#/public/archive";
          return;
        }
      } else {
        if (hash.startsWith("#/public/") || !hash) {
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
window.addEventListener("hashchange", boot);

boot();
