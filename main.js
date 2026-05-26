import { renderApp } from "./components/app.js";
import { getCurrentUserId, setCurrentUserId } from "./lib/current-user.js";

const root = document.querySelector("#app");

function boot() {
  renderApp(root, {
    currentUserId: getCurrentUserId(),
    onUserChange(nextUserId) {
      setCurrentUserId(nextUserId);
      boot();
    },
    onCommitteeConfirmed() {
      boot();
    },
  });
}

boot();
