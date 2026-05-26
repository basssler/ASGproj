import { renderApp } from "./components/app.js";
import { getCurrentUserId, setCurrentUserId } from "./lib/current-user.js";
import { bills } from "./lib/mock/bills.js";

const root = document.querySelector("#app");
let selectedBillId = bills[0]?.id || null;

function boot() {
  renderApp(root, {
    currentUserId: getCurrentUserId(),
    selectedBillId,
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
  });
}

boot();
