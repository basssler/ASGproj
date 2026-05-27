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

boot();
