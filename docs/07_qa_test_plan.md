# QA Test Plan

## First-meeting release checks

`npm test` includes the earlier workflow suite plus voting, session cookie/CSRF/refresh/logout, roster validation, and logical database/document restore checks. `npm run validate:voting-http` covers 51 synthetic concurrent HTTP ballots and a close race. `npm run validate:concurrency` requires a new disposable localhost PostgreSQL 17 database and exercises independent connections; it refuses remote databases. Hosted Auth, direct PostgREST privacy, real roster capacity, campus Wi-Fi, phones/projector, and an actual export/restore are required before official use. Evidence and owner checkpoints are in `docs/13_first_meeting_launch.md`.

Run QA by milestone and preserve regression tests for prior milestones.

## Supabase Pre-Voting Backend (2026-09-04)

Run `npm test`. The runtime API tests verify Auth transport/error handling and every internal route using local identity fixtures; the 20 PostgreSQL-engine checks execute the actual migration, permissions, workflow prerequisites, atomic rollback/audit, duplicate/version conflicts, and logical restore. Nine HTTP-to-PostgreSQL integration scenarios verify the complete pre-voting path through Express. Fifteen frontend tests cover transport, invitation handling, workflow controls, privacy, explicit demo separation, and save/navigation feedback. Document archive tests verify copied bytes, checksums, missing files, inventory, and private/public metadata.

These local tests do not verify a hosted Supabase project, real email/invitation delivery, PostgREST/JWT configuration, separate-connection lock contention, or the full managed-database backup restore. Complete the [hosted acceptance gate](12_supabase_pilot_runbook.md#hosted-acceptance-gate) before a controlled pilot. Static Milestones 5–7 are demonstration regression checks only; their voting actions have no pilot API routes.

## Auth And Roles
- User can load with Senator, Committee Chair, Chair of Senate, Pro Tempore, Admin, and Public Viewer roles.
- Admin-only controls are hidden from senators and public viewers.
- Inactive senators cannot submit legislation or vote in later milestones.

## Senator Onboarding
- Page says `Confirm Assigned Committee`.
- Page says `Confirm the committee you have already been assigned to.`
- Implementation does not say `Apply for a committee`, `Choose your committee`, or `Request committee placement`.

## Committee Directory
- Directory shows committee name, chair, members, active legislation, and committee reports.
- Public sees public-safe data only.
- Admin correction controls are hidden from public and senators.

## Bill Submission
- Active senator submits a bill draft with required fields.
- Missing title, different current Senator sponsor, author, required attestations, document URL, or summary blocks submission. A bill committee and bill number remain unset until their authorized later stages.
- Submitted bill enters Draft Submitted.
- Public viewers and inactive senators cannot submit.

## Filing, Review, Rejection, And Resubmission
- Pro Tempore can file a bill.
- Filing creates Filed by Pro Tempore and Under Chair Review status events.
- Pro Tempore cannot accept/reject a bill for First Reading.
- Chair of Senate can accept/reject a bill for First Reading.
- Rejection without notes fails.
- Rejection with notes succeeds.
- A Senator author can resubmit a rejected bill; sponsorship alone does not grant resubmission authority.
- Resubmission awaits Pro Tempore filing.
- Rejected drafts and rejection notes remain private.
- Rejected drafts are visible to the Pro Tempore for revision follow-up.
- Old `Under Chair/Pro Tempore Review` status is not used in new mock data or UI.

## First Reading
- Accepted bill can be scheduled for First Reading.
- Chair selects an existing Senate meeting/date when scheduling First Reading.
- First Reading schedule UI does not silently select the next scheduled meeting.
- Bill not Accepted for First Reading cannot be scheduled for First Reading.
- Scheduled First Reading can be completed.
- First Reading completion creates status event and audit placeholder.
- Committee report is not required to complete First Reading.

## Committee Referral And Reports
- Chair can refer bill to committee after First Reading.
- Committee Report Pending status appears after referral.
- Committee report can only be submitted after referral.
- Committee chair can submit report for the relevant committee.
- Committee report form records committee Yes, No, and Abstain totals.
- Committee report page renders a generated report preview/template from structured fields.
- Recommendation must support Pass, Pass with Amendments, Do Not Pass, and Hold.
- Committee report is required before Second Reading/vote scheduling.

## Meeting Agenda
- Agenda shows meeting title, date/time/location, agenda published status, quorum requirement, and empty states.
- Agenda sections follow the complete adopted order from Call to Order through Adjournment.
- First Reading, committee report, and Second Reading/vote render as item kinds inside Old Business or New Business, not as invented top-level sections.
- Preliminary and official agenda publication timestamps are visible; the official deadline is at least 12 hours before the meeting.
- First Reading items, Committee Report items, and Second Reading/Scheduled Vote items render with bill status chips.

## Second Reading / Vote Scheduling
- Bill with submitted committee report can be scheduled for Second Reading/vote.
- Scheduling requires meeting, motion text, exact bill revision, and committee report reference.
- Scheduling creates agenda item.
- Scheduling creates pending vote-session shell only.
- No vote can be opened.
- No senator voting buttons exist.
- No public pop-out voting window is created.
- No vote totals are calculated.

## Live Voting
- Open public pop-out must hide totals and choices.
- Internal senator view may show vote buttons only when vote is open.
- Closed vote records lock unless corrected through an audited admin flow.
- Chair of Senate can open and close a pending vote session.
- Unauthorized users cannot open or close a vote session.
- Active eligible senators can vote Yes, No, Abstain, or Present while open.
- Inactive senators and Public Viewer users cannot vote.
- One current vote per senator per vote session is maintained.
- Vote changes are allowed while open for MVP.
- Closing a vote calculates Yes, No, Abstain, and Present totals.
- Quorum is calculated as `Math.floor(senatorsOnRoll / 2) + 1`.
- Passage requires quorum and Yes votes greater than No votes; abstentions are recorded but do not count toward passage.
- No Public Record Published status is created until the public archive milestone.

## Public Archive
- Rejected private drafts do not appear.
- Public archive can filter public records by legislative session.
- Public archive publishes only final public records in a later milestone.

## Admin Controls
- Corrections require reason and audit log entry in later milestones.
- Non-admin cannot access correction controls.
