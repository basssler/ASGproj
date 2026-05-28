import { findCommitteeById } from "../../lib/mock/committees.js";
import { findMembershipBySenatorId } from "../../lib/mock/committee-memberships.js";
import { senators } from "../../lib/mock/senators.js";
import { bills } from "../../lib/mock/bills.js";
import { voteRecords } from "../../lib/mock/vote-records.js";

export function renderSenatorDirectory() {
  const selectedSenator = senators[0];
  const selectedMembership = findMembershipBySenatorId(selectedSenator.id);
  const selectedCommittee = selectedMembership ? findCommitteeById(selectedMembership.committeeId) : null;
  const sponsoredBills = bills.filter((bill) => bill.sponsorSenatorProfileId === selectedSenator.id);
  const selectedVotes = voteRecords.filter((record) => record.senatorProfileId === selectedSenator.id);

  return `
    <article class="card senator-directory-card" id="members" data-testid="senator-directory">
      <div class="card-header">
        <div>
          <p class="eyebrow">Members</p>
          <h2 class="card-title">Senator Directory</h2>
          <p class="card-copy">View current senator status, assigned committee, eligibility, and public-safe legislative activity.</p>
        </div>
      </div>
      <div class="member-directory-layout">
        <div class="member-table-panel">
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Senator</th>
                  <th>Constituency</th>
                  <th>Committee</th>
                  <th>Status</th>
                  <th>Voting</th>
                </tr>
              </thead>
              <tbody>
                ${senators.map(renderSenatorRow).join("")}
              </tbody>
            </table>
          </div>
        </div>
        <aside class="member-profile-panel">
          <div class="member-profile-top">
            <span class="avatar large">${selectedSenator.firstName[0]}${selectedSenator.lastName[0]}</span>
            <h3>${selectedSenator.firstName} ${selectedSenator.lastName}</h3>
            <p>${selectedSenator.senateRole}</p>
            <span class="chip ${selectedSenator.votingEligible ? "chip-success" : "chip-warning"}">
              ${selectedSenator.votingEligible ? "Voting Eligible" : "Voting Blocked"}
            </span>
          </div>
          <dl class="details-grid">
            ${detail("Committee", selectedCommittee?.name || "No committee")}
            ${detail("Constituency", selectedSenator.constituency)}
            ${detail("Term", selectedSenator.term)}
            ${detail("Profile", selectedSenator.profileConfirmedAt ? "Confirmed" : "Incomplete")}
          </dl>
          <section>
            <h4 class="section-title">Sponsored Legislation</h4>
            ${
              sponsoredBills.length
                ? `<div class="mini-list">
                    ${sponsoredBills.map((bill) => `<div><strong>${bill.billNumber}</strong><span>${bill.title} - ${bill.status}</span></div>`).join("")}
                  </div>`
                : `<div class="empty-state">No sponsored legislation is listed for this senator.</div>`
            }
          </section>
          <section>
            <h4 class="section-title">Voting Record Summary</h4>
            <div class="member-vote-stats">
              ${memberStat("Votes", selectedVotes.length)}
              ${memberStat("Yes", selectedVotes.filter((record) => record.choice === "Yes").length)}
              ${memberStat("No", selectedVotes.filter((record) => record.choice === "No").length)}
            </div>
          </section>
        </aside>
      </div>
    </article>
  `;
}

function renderSenatorRow(senator, index) {
  const membership = findMembershipBySenatorId(senator.id);
  const committee = membership ? findCommitteeById(membership.committeeId) : null;
  return `
    <tr class="${index === 0 ? "selected-row" : ""}">
      <td>
        <div class="member-cell">
          <span class="avatar">${senator.firstName[0]}${senator.lastName[0]}</span>
          <span><strong>${senator.firstName} ${senator.lastName}</strong><small>${senator.senateRole}</small></span>
        </div>
      </td>
      <td>${senator.constituency}</td>
      <td>${committee?.name || "No committee"}</td>
      <td><span class="chip ${senator.activeStatus === "active" ? "chip-success" : "chip-warning"}">${senator.activeStatus}</span></td>
      <td>${senator.votingEligible ? "Eligible" : "Not eligible"}</td>
    </tr>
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

function memberStat(label, value) {
  return `
    <div class="metric">
      <span class="metric-value">${value}</span>
      <span class="metric-label">${label}</span>
    </div>
  `;
}
