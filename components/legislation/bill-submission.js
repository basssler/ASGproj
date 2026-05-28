import { findCommitteeById } from "../../lib/mock/committees.js";
import { findMembershipBySenatorId } from "../../lib/mock/committee-memberships.js";
import { canSubmitBillDraft } from "../../lib/workflow.js";

export function renderBillSubmission({ user, senatorProfile }) {
  const membership = senatorProfile ? findMembershipBySenatorId(senatorProfile.id) : null;
  const committee = membership ? findCommitteeById(membership.committeeId) : null;
  const canSubmit = canSubmitBillDraft(user, senatorProfile);

  return `
    <article class="card" id="bill-submission" data-testid="bill-submission">
      <div class="card-header">
        <div>
          <p class="eyebrow">Bill Draft Submission</p>
          <h2 class="card-title">Submit Draft For Filing</h2>
          <p class="card-copy">
            Submitted drafts are received and filed by Jackson, Pro Tempore. Luis, Chair of Senate, then decides whether the bill is accepted for First Reading or returned for revision.
          </p>
        </div>
      </div>

      ${
        canSubmit
          ? renderSubmissionForm({ senatorProfile, committee })
          : `<div class="empty-state" data-testid="bill-submission-disabled">
              Bill draft submission is available only to active eligible senators with an assigned committee.
            </div>`
      }
    </article>
  `;
}

function renderSubmissionForm({ senatorProfile, committee }) {
  return `
    <form class="form-grid" data-form="bill-submission">
      <label class="form-field">
        <span class="field-label">Bill title</span>
        <input class="input" name="title" type="text" placeholder="Enter bill title" required />
      </label>
      <label class="form-field">
        <span class="field-label">Bill type</span>
        <select class="input" name="billType">
          <option value="Bill">Bill</option>
          <option value="Resolution">Resolution</option>
          <option value="Amendment">Amendment</option>
        </select>
      </label>
      <label class="form-field">
        <span class="field-label">Sponsor</span>
        <input class="input" name="sponsor" type="text" value="${senatorProfile.firstName} ${senatorProfile.lastName}" disabled />
      </label>
      <label class="form-field">
        <span class="field-label">Co-sponsors placeholder</span>
        <input class="input" name="coSponsors" type="text" placeholder="Co-sponsors can be modeled in a later milestone" disabled />
      </label>
      <label class="form-field">
        <span class="field-label">Assigned committee</span>
        <input class="input" name="assignedCommittee" type="text" value="${committee?.name || ""}" disabled />
        <input name="assignedCommitteeId" type="hidden" value="${committee?.id || ""}" />
      </label>
      <label class="form-field">
        <span class="field-label">Draft document placeholder</span>
        <input class="input" name="documentUrl" type="text" placeholder="Draft document placeholder or URL" />
      </label>
      <label class="form-field form-field-wide">
        <span class="field-label">Plain-English summary</span>
        <textarea class="textarea" name="plainEnglishSummary" rows="4" required></textarea>
      </label>
      <label class="form-field form-field-wide">
        <span class="field-label">Notes to Pro Tempore and Chair</span>
        <textarea class="textarea" name="notesToReviewers" rows="3"></textarea>
      </label>
      <div class="form-actions">
        <button class="primary-button" type="submit">Submit Draft</button>
        <p class="form-message" data-message="bill-submission"></p>
      </div>
    </form>
  `;
}
