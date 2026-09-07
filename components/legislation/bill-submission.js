import { findCommitteeById } from "../../lib/mock/committees.js";
import { findMembershipBySenatorId } from "../../lib/mock/committee-memberships.js";
import { senators } from "../../lib/mock/senators.js";
import { escapeHtml } from "../../lib/html.js";
import { canSubmitBillDraft } from "../../lib/workflow.js";

export function renderBillSubmission({ user, senatorProfile }) {
  const membership = senatorProfile ? findMembershipBySenatorId(senatorProfile.id) : null;
  const committee = membership ? findCommitteeById(membership.committeeId) : null;
  const canSubmit = canSubmitBillDraft(user, senatorProfile);

  return `
    <article class="card" id="bill-submission" data-testid="bill-submission">
      <div class="card-header">
        <div>
          <p class="eyebrow">Legislation Intake</p>
          <h1 class="card-title">Submit a Draft for Filing</h1>
          <p class="card-copy">
            The Chair Pro Tempore receives and files drafts. The Chair of Senate then accepts, returns, or defers the draft before First Reading.
          </p>
        </div>
        <span class="chip chip-info">2026–2027 session</span>
      </div>

      <section class="procedure-callout" aria-labelledby="submission-requirements-title">
        <div class="procedure-callout-icon" aria-hidden="true"><span class="material-symbols-outlined">fact_check</span></div>
        <div>
          <h2 id="submission-requirements-title">Before you submit</h2>
          <p>Include numbered lines, in-text APA citations where required, at least one Senator author, and a different current Senator as sponsor. A bill number and committee referral are assigned later in the process.</p>
        </div>
      </section>

      ${
        canSubmit
          ? renderSubmissionForm({ senatorProfile, committee })
          : `<div class="empty-state" data-testid="bill-submission-disabled">
              Submission is available only to active Senators who have confirmed their assigned committee.
            </div>`
      }
    </article>
  `;
}

function renderSubmissionForm({ senatorProfile, committee }) {
  const authorName = `${senatorProfile.firstName} ${senatorProfile.lastName}`;
  const eligibleSponsors = senators.filter(
    (senator) => senator.id !== senatorProfile.id && senator.activeStatus === "active" && senator.votingEligible,
  );

  return `
    <form class="form-grid" data-form="bill-submission">
      <label class="form-field form-field-wide">
        <span class="field-label">Legislation title <span aria-hidden="true">*</span></span>
        <input class="input" name="title" type="text" maxlength="180" autocomplete="off" placeholder="Enter the formal title" required />
      </label>
      <label class="form-field">
        <span class="field-label">Legislation type <span aria-hidden="true">*</span></span>
        <select class="input" name="billType" required>
          <option value="Bill">Bill</option>
          <option value="Resolution">Resolution</option>
          <option value="Amendment">Amendment</option>
        </select>
      </label>
      <label class="form-field">
        <span class="field-label">Submitting Senator author</span>
        <input class="input" type="text" value="${escapeHtml(authorName)}" disabled />
      </label>
      <label class="form-field">
        <span class="field-label">Additional authors</span>
        <input class="input" name="authorNames" type="text" maxlength="300" placeholder="Separate names with commas" />
      </label>
      <label class="form-field">
        <span class="field-label">Senator sponsor <span aria-hidden="true">*</span></span>
        <select class="input" name="sponsorSenatorProfileId" required>
          <option value="">Select a Senator sponsor</option>
          ${eligibleSponsors
            .map((senator) => `<option value="${escapeHtml(senator.id)}">${escapeHtml(`${senator.firstName} ${senator.lastName}`)}</option>`)
            .join("")}
        </select>
        <span class="field-help">The sponsor must be a current Senator who is not also the submitting Senator author.</span>
      </label>
      <label class="form-field">
        <span class="field-label">Submission method <span aria-hidden="true">*</span></span>
        <select class="input" name="submissionMethod" required>
          <option value="Online platform">Online platform (Friday by 5:00 PM)</option>
          <option value="Email to Chair Pro Tempore">Email to Chair Pro Tempore (Friday by 11:59 PM)</option>
        </select>
      </label>
      <label class="form-field form-field-wide">
        <span class="field-label">Draft document link <span aria-hidden="true">*</span></span>
        <input class="input" name="documentUrl" type="url" inputmode="url" placeholder="https://…" required />
        <span class="field-help">Use a link that Senate leadership can open. The accepted version becomes the public reading copy.</span>
      </label>
      <label class="form-field form-field-wide">
        <span class="field-label">Plain-English summary <span aria-hidden="true">*</span></span>
        <textarea class="textarea" name="plainEnglishSummary" rows="4" maxlength="1200" required></textarea>
      </label>
      <label class="form-field form-field-wide">
        <span class="field-label">Supporting materials</span>
        <textarea class="textarea" name="supportingMaterials" rows="3" maxlength="1200" placeholder="List supporting documents, data, or source links included with the draft."></textarea>
      </label>
      <label class="form-field form-field-wide">
        <span class="field-label">Notes to the Chair Pro Tempore and Chair of Senate</span>
        <textarea class="textarea" name="notesToReviewers" rows="3" maxlength="800"></textarea>
      </label>
      <label class="check-field form-field-wide">
        <input name="citationsConfirmed" type="checkbox" required />
        <span>I confirm the draft uses numbered lines and includes required citations and supporting materials.</span>
      </label>
      <label class="check-field form-field-wide">
        <input name="undergraduateScopeConfirmed" type="checkbox" required />
        <span>I confirm this legislation stays within ASG’s undergraduate jurisdiction and does not directly affect the graduate/professional student government without an authorized exception.</span>
      </label>
      <div class="submission-context form-field-wide">
        <span class="material-symbols-outlined" aria-hidden="true">groups</span>
        <span>Your confirmed assignment is <strong>${escapeHtml(committee?.name || "not on file")}</strong>. This does not pre-assign the draft; referral occurs after First Reading.</span>
      </div>
      <div class="form-actions form-field-wide">
        <button class="primary-button" type="submit">Submit Draft for Filing</button>
        <p class="form-message" data-message="bill-submission" role="status" aria-live="polite"></p>
      </div>
    </form>
  `;
}
