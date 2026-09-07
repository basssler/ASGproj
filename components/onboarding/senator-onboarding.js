import { findCommitteeById } from "../../lib/mock/committees.js";
import { canConfirmOwnCommittee, canSubmitBillEventually, canVoteEventually } from "../../lib/permissions.js";

export function renderSenatorOnboarding({ user, senatorProfile, membership }) {
  if (!senatorProfile) {
    return `
      <article class="card" id="senator-onboarding" data-testid="senator-onboarding">
        <div class="card-header">
          <div>
            <p class="eyebrow">Senator Onboarding</p>
            <h1 class="card-title">No senator profile</h1>
            <p class="card-copy">This user does not have a Senate profile in the mock data.</p>
          </div>
        </div>
      </article>
    `;
  }

  const committee = membership ? findCommitteeById(membership.committeeId) : null;
  const isActive = senatorProfile.activeStatus === "active";
  const votingEligible = canVoteEventually(user, senatorProfile);
  const submissionEligible = canSubmitBillEventually(user, senatorProfile);

  return `
    <article class="card" id="senator-onboarding" data-testid="senator-onboarding">
      <div class="card-header">
        <div>
          <p class="eyebrow">Senator Onboarding</p>
          <h1 class="card-title">Confirm Assigned Committee</h1>
          <p class="card-copy">Confirm the committee you have already been assigned to.</p>
        </div>
        <span class="chip ${isActive ? "chip-success" : "chip-danger"}">
          ${isActive ? "Active" : "Inactive"}
        </span>
      </div>

      <dl class="details-grid">
        ${detail("Name", `${senatorProfile.firstName} ${senatorProfile.lastName}`)}
        ${detail("UARK email", senatorProfile.uarkEmail)}
        ${detail("Constituency", senatorProfile.constituency)}
        ${detail("Senate role", senatorProfile.senateRole)}
        ${detail("Term", senatorProfile.term)}
        ${detail("Voting eligibility", votingEligible ? "Eligible" : "Not eligible")}
      </dl>

      <hr class="divider" />

      <section aria-labelledby="committee-confirmation-title">
        <h3 id="committee-confirmation-title" class="section-title">Assigned committee</h3>
        ${
          committee
            ? `
                <div class="details-grid">
                  ${detail("Committee", committee.name)}
                  ${detail("Meeting time", committee.meetingTime)}
                  ${detail("Confirmation state", formatConfirmationStatus(membership.confirmationStatus))}
                  ${detail("Confirmed at", membership.confirmedAt ? formatDate(membership.confirmedAt) : "Not confirmed")}
                </div>
                <div class="status-row" style="margin-top: 14px;">
                  <span class="chip ${votingEligible ? "chip-success" : "chip-danger"}">
                    ${votingEligible ? "Voting eligible" : "Voting blocked"}
                  </span>
                  <span class="chip ${submissionEligible ? "chip-info" : "chip-warning"}">
                    Bill submission: ${submissionEligible ? "eligible" : "not eligible"}
                  </span>
                </div>
                <div style="margin-top: 16px;">
                  <button
                    type="button"
                    class="primary-button"
                    data-action="confirm-committee"
                    ${canConfirmOwnCommittee(user, senatorProfile, membership) ? "" : "disabled"}
                  >
                    Confirm Assigned Committee
                  </button>
                </div>
              `
            : `
                <div class="empty-state" data-testid="no-committee-assignment">
                  No assigned committee is currently on file. Contact Senate leadership or an administrator to correct this.
                </div>
              `
        }
      </section>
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

export function formatConfirmationStatus(status) {
  const labels = {
    pending_confirmation: "Pending confirmation",
    self_confirmed: "Self confirmed",
    admin_verified: "Admin verified",
    admin_corrected: "Admin corrected",
  };

  return labels[status] || "Unknown";
}

function formatDate(value) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
