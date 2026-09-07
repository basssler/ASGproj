# Decision Log

## 2026-09-04: Approved first-meeting operational voting scope

User approved ordinary legislative voting and free hosting. Chair and Pro Tempore may operate votes; only Chair certifies/publishes. Officer attendance gates opening and ordinary submitted ballots gate result quorum. Chair is an exceptional voter outside the ordinary quorum denominator; official roster approval must confirm the identified Chair and regular roll. Timer is advisory. Ordinary ballots freeze in a Closing phase before one audited Chair Yes/No ballot can cause/break a tie. No quorum yields Other Final Result: Quorum Not Met. Nonparticipants are labeled No ballot submitted. Admin corrections change existing ballots, retain old publications, and require Chair recertification; no late-ballot creation/reopening is implemented. These choices supersede earlier unresolved operator/publication/timer assumptions.

Technical defaults: same-origin HttpOnly session cookies and refresh; 3-second polling with bounded backoff; short database transaction mutex serializes vote commands; roles are never taken from client metadata. Render Free is the chosen host with owner approval at account/publication checkpoints. Manual invitation/recovery links are generated locally for individual delivery by Max; privileged keys remain outside runtime. Senator assignments are recorded before confirmation; Admin corrections are audited. Account security, cloud grants, official roster and hosted rehearsal remain owner checkpoints. Successor handoffs and a second maintainer are deferred.

Use this file to record product decisions and unresolved assumptions so Codex and future contributors do not guess.

### 2026-09-05: Runtime sessions require current Auth session state
Decision: Browser runtime authentication uses only same-origin HttpOnly cookies. The database actor helper requires the authenticated JWT session identifier to correspond to a current `auth.sessions` row, in addition to verified email, active roster membership, and role checks. Login throttling is scoped to the normalized email plus source IP so a shared campus network does not prevent unrelated senators from signing in after another user's failures.

Reason: A revoked Supabase access JWT can otherwise remain usable until its normal expiry. The additional database check makes logout/session revocation effective for authorization decisions while retaining cookie refresh and avoiding browser credential storage.

## Confirmed Decisions

### 2026-09-04: Supabase Free Pre-Voting Backend Milestone
Decision: Implement managed PostgreSQL through Supabase for development and a controlled pre-voting pilot. This supersedes the older product scope note excluding Supabase for this explicitly requested milestone. Preserve the static demonstration separately. Do not activate production live voting, ballots, real-time vote transport, final vote publication, or prototype voting endpoints in the pilot.

Reason: The user selected Supabase Free and authorized local implementation, tests, and documentation. Cloud provisioning, remote migrations, public deployment, paid services, pushing commits, and university IT approval remain separate decisions. ASG capital improvements is a potential future funding source, not existing purchasing authorization.

### 2026-09-04: Retain Express With Database-Owned Workflow Transactions
Decision: Retain Express and browser rendering modules. Express verifies Supabase Auth identity and calls narrow PostgREST RPCs with the user's token. Private `senate` tables have RLS and no direct browser-role access; security-definer workflow functions enforce roles, eligibility, state/version checks, numbering uniqueness, and atomic status/audit records. No privileged Supabase key or database credential is required by the running app.

Reason: One transactional database implementation avoids duplicating workflow mutations in Express and PostgreSQL. Public data comes from an explicit accepted-revision allowlist; submitted and rejected working revisions remain private. Server-side roster data, not browser choices or signup metadata, grants authority.

### 2026-09-04: Invite-Only Authentication Does Not Establish UARK SSO (superseded in part 2026-09-05)
Decision: Prepare an invite-only Supabase email/password pilot with public signup and anonymous sign-in disabled. Require email confirmation and a separately approved roster/role mapping to the Auth UUID. Do not assume Microsoft tenant access, institution approval, or that an email suffix proves Senate eligibility. Runtime authentication now uses HttpOnly cookies and a current-session database check; no browser token is retained after the invitation exchange.

Reason: This provides an implementable verified-account boundary without inventing UARK integration. Real invitations require approved SMTP configuration and tested password setup/recovery. Ordinary senators must not become Supabase organization members to bypass the default test-mail restrictions.

### 2026-09-04: Preserve Submitted Versions and Separate Document Custody
Decision: Preserve submitted revisions and committee reports as append-only records. Chair acceptance requires a separate public reading-copy URL and SHA-256 checksum, stored independently from the private working revision URL and locked after acceptance; a later private revision never replaces it automatically. A linked document's bytes are not made immutable by freezing its URL in PostgreSQL. For the pilot, the records custodian must archive the accepted version at a controlled immutable/read-only public URL and back up all referenced document bytes with a visibility/checksum manifest.

Reason: The user requires auditable accepted copies without adding document storage/parsing to this milestone. Managed file ingestion and automated verification of remote file bytes remain a future hardening option; a recorded checksum and immutable metadata alone do not guarantee external content integrity. A missing archive/export is a readiness gap to resolve before operational reliance.

### 2026-09-04: Holds, Final Reports, and Pending Vote Preparation
Decision: Retain multiple committee reports. Holds require their follow-up metadata and remain pending. Only an eligible final Pass, Pass with Amendments, or Do Not Pass report unlocks Second Reading scheduling. Scheduling creates a pending shell with its exact revision/report/motion references and cannot open voting.

Reason: This implements the authoritative workflow and prevents the prototype's single-report schema or later voting actions from changing the pre-voting process.

Pilot assumptions: One final report is allowed after any number of Holds; report corrections require a future audited revision procedure. Second Reading remains gated by completed First Reading and an eligible report; no extra later-calendar-meeting rule is imposed. Once a preliminary or official agenda is published, this milestone conservatively locks further scheduling because an authorized publication/order-change procedure is not implemented. Numbering uses a transactional `ASG-<session>-<sequence>` format, starting at `001`; the initial session is `2026-2027`. Confirm this numbering format and sequencing with the Chair before using official records. These conservative implementation limits do not establish new parliamentary rules.

### 2026-09-04: Free Pilot Requires Independent Continuity and Separate Hosting
Decision: Document the currently verified Free limits, low-activity pausing, lack of automatic backup entitlement, maintainer-owned exports, local restore evidence, and remaining hosted restore/acceptance checks in `docs/12_supabase_pilot_runbook.md`. App hosting, primary owner, backup maintainer, SMTP, archive destination, and operational recovery targets need concrete assignments before pilot launch. Keep Kevin Deepak's ASG Service Portal and its data separate.

Reason: Database provisioning does not host Express or satisfy legislative continuity. The Free choice is suitable for local development and a supervised pilot only after setup and recovery checks; funding/upgrade triggers are documented rather than automatically purchasing infrastructure.

### 2026-09-02: 2026 Governing Documents Reconciled
Decision: The June 2026 ASG Constitution, 2026–2027 Senate Standing Rules, July 2026 ASG Code, and Supreme Constitution govern the frontend workflow. Draft intake does not assign a bill number or committee; Chair acceptance assigns the number and public reading copy; committee referral occurs only after First Reading.

Reason: The production frontend must encode the current adopted procedure before the SQL schema and services are finalized.

### 2026-09-02: Hold Is Not a Final Committee Report
Decision: A Hold recommendation records the reason, required action, and report-by meeting while leaving the bill in Committee Report Pending. Do Not Pass remains a final committee recommendation and does not prevent Senate debate or vote.

Reason: The Standing Rules distinguish a request for more time from a committee recommendation on final consideration.

### 2026-09-02: Agenda Uses the Adopted Order
Decision: First Reading, committee reports, and subsequent readings are item types within Old Business or New Business, not standalone top-level agenda sections. The portal records preliminary and official agenda publication timestamps.

Reason: The 2026–2027 Standing Rules prescribe the regular meeting order and publication deadlines.

### 2026-09-02: Chair Ballot Is Exception-Locked
Decision: The Chair of Senate cannot cast an ordinary electronic ballot. A future backend action must explicitly record that the Chair is voting to break or cause a tie, except in a secret ballot.

Reason: The ASG Constitution limits when the Chair may vote.

### 2026-05-25: Product Framing
Decision: Build the ASG Senate Legislative Portal as a Senate operating layer, not just a voting app.

Reason: The system must manage legislation, committees, meetings, votes, and public records together.

### 2026-05-25: Committee Confirmation
Decision: Senators confirm their already-assigned committee during onboarding.

Reason: Committee assignments are known before senators use the portal. The app must not act like a committee application system.

### 2026-05-25: Public Vote Timing
Decision: Public vote totals are hidden while a vote is open and revealed only after voting closes.

Reason: This preserves vote privacy during live voting while supporting public transparency after close.

### 2026-05-25: Frontend And Mock Data First
Decision: Build with frontend/mock data before backend, auth, database, or realtime integrations.

Reason: The workflow and UI should be validated before production infrastructure is added.

### 2026-05-25: Stitch As Visual Reference
Decision: Use the uploaded Stitch prototype and `docs/09_stitch_design_system.md` as the primary visual reference.

Reason: Stitch provides the desired institutional visual direction, but product logic must come from the docs.

### 2026-05-26: Corrected Filing And Chair Review Procedure
Decision: The Pro Tempore receives/files submitted bills, and only the Chair of Senate accepts or rejects bills for First Reading in the MVP.

Reason: Procedure clarification corrected the prior joint-review assumption.

### 2026-05-26: Committee Report Timing Corrected
Decision: First Reading does not require a committee report. After First Reading, the Chair refers legislation to a standing committee, and the committee chair submits the report before Second Reading.

Reason: Procedure clarification aligned the portal with Standing Rules anchors.

### 2026-05-26: Milestone 4 Stops At Pending Vote Shells
Decision: Second Reading/vote scheduling may create a pending vote-session shell, but it must not open voting or show vote controls/totals.

Reason: Live voting remains a later milestone.

### 2026-05-27: Milestone 5 Mock Live Voting Operator
Decision: In Milestone 5, the Chair of Senate is the only mock user who can open and close vote sessions. Pro Tempore remains view-only unless ASG later delegates meeting operation authority.

Reason: The source docs identify Chair-only authority for scheduling and leave live vote operators unresolved. This keeps M5 conservative while preserving a clear place to add delegation later.

### 2026-05-27: Milestone 5 Mock Quorum Roll (Superseded 2026-09-02)
Decision: The earlier quorum of two is retired. The four-person sample roll uses a quorum of three under `Math.floor(senatorsOnRoll / 2) + 1`; a full 51-Senator roll would require 26.

Reason: Quorum is a simple majority of Senators on the official roll. The mock roll is explicitly four people and must use the same formula the backend will apply to the live roll.

### 2026-07-08: Quorum Is Gate, Passage Is Yes Greater Than No
Decision: Quorum is calculated as `Math.floor(senatorsOnRoll / 2) + 1`, and ordinary bills/resolutions pass only when quorum is met and Yes votes are greater than No votes.

Reason: The UARK ASG Constitution defines quorum separately as a simple majority of senators on roll and ordinary legislation as passing by majority vote. Abstentions are recorded but do not count toward passage under the current Robert's Rules default interpretation.

### 2026-07-08: Rejected Drafts Route Through Pro Tempore Follow-Up (Superseded 2026-09-02)
Decision: The Chair returns a draft for revision with notes, and a Senator author submits the next revision. The Chair Pro Tempore retains filing and drafting-resource responsibilities but is not modeled as the author or sponsor.

Reason: The Standing Rules distinguish author, sponsor, filing, and Chair-review responsibilities.

### 2026-05-27: Milestone 5 Close Does Not Publish Archive
Decision: Closing a vote calculates totals, creates status/audit placeholders, and moves the bill to Passed, Failed, or Other Final Result, but does not create Public Record Published.

Reason: Public archive/search and publication workflows remain Milestone 6.

### 2026-05-27: Milestone 7 Corrections Are Audited Placeholders
Decision: Admin correction flows in Milestone 7 require a correction reason and create append-only audit log entries. Closed vote and public record corrections are modeled as placeholders/flags rather than silent direct edits.

Reason: The static prototype needs defensible correction intent and audit coverage before backend integration, while full immutable correction workflows remain a later production-hardening concern.

### 2026-05-27: Milestone 7 Workflow Exceptions Are Surfaced, Not Auto-Fixed
Decision: Workflow exception checks identify inconsistent bill, vote, and public record states for Admin review, but do not automatically repair records.

Reason: Silent fixes would hide governance-sensitive assumptions. Admin review should choose an explicit audited correction path.

## Unresolved Decisions

| Decision | Current MVP assumption | Risk if wrong | Recommended ASG confirmation source | Impacted files/features |
| --- | --- | --- | --- | --- |
| Whether Present counts toward quorum | Present counts toward quorum for MVP. | Quorum display and result validity may be wrong. | ASG voting procedure, Parliamentarian. | Voting rules, VoteRecord, quorum UI, tests. |
| Whether Abstain affects passage threshold | Abstain is recorded but does not determine passage for ordinary bills/resolutions; passage is quorum met and Yes greater than No. | Special motion thresholds may differ. | ASG bylaws/procedure, Parliamentarian. | `lib/voting.js`, vote results, public archive. |
| Whether senators can change votes before close | Vote changes are allowed while vote is open for MVP. | Live vote behavior may not match Senate procedure. | Chair of Senate, Pro Tempore, Parliamentarian. | Senator voting screen, VoteRecord history, audit log. |
| Whether timer expiration auto-closes vote | Timer does not auto-close vote for MVP unless explicitly implemented later. | A vote may stay open longer than procedure allows. | Chair of Senate, meeting procedure. | Live voting control panel, timer, tests. |
| Whether committee reports can be edited after submission | Submitted reports are treated as final for Milestone 4. | Reports may need a revision/correction process. | Committee chairs, Chair of Senate, Pro Tempore. | Committee report page, permissions, audit log. |
| Whether rejected drafts are ever public | Rejected drafts are private for MVP. | Public archive could expose sensitive draft/rejection material. | Chair of Senate, Pro Tempore, records policy. | Public archive, bill detail, review queue. |
| Whether absent senators appear in roll-call record | Unresolved; MVP can omit absent senators or mark them only after confirmation. | Public roll-call may be incomplete or misleading. | Secretary, ASG public records expectations. | Public roll-call, VoteRecord, archive. |
| What vote thresholds apply to different motion types | Ordinary bills/resolutions use quorum as a gate and Yes greater than No for passage. | Some motions may require different thresholds. | ASG bylaws/procedure, Parliamentarian. | VoteSession, result calculation, QA. |
| Whether live vote submitted-status should show senator names or only counts | Counts are always allowed; names may be shown only if ASG confirms. | Showing names could create pressure or violate expectations. | Chair of Senate, Pro Tempore, Parliamentarian. | Public pop-out, senator voting status, privacy tests. |
| Whether public archive publishes immediately after vote close or after admin confirmation | MVP may publish after close; admin confirmation remains recommended before production. | Public could see uncertified or incorrect results. | Secretary, Chair of Senate, records policy. | Vote close flow, PublicBillRecord, archive, audit log. |
| Whether Admin can directly correct published public record content | Milestone 7 only flags correction need and logs an audit placeholder. | Public records could be changed without a clear certification or correction policy. | Secretary, records policy, Chair of Senate. | PublicBillRecord, admin dashboard, audit log. |
| Whether workflow exception warnings should block actions | Milestone 7 surfaces warnings without blocking unrelated actions. | Prototype may permit operations while another record is inconsistent. | Chair of Senate, Pro Tempore, Parliamentarian. | Workflow audit, admin dashboard, future backend guards. |

## Milestone 0 Conflict Notes

### 2026-05-26: Older Status Names Replaced
Conflict: Existing docs and prompts used older statuses such as `Draft`, `Submitted for Review`, `Returned for Revision`, `Vote Open`, `Tabled`, and `Archived`.

Resolution: Replaced source-of-truth docs with the required lifecycle in `docs/02_asg_legislative_workflow.md`, beginning with `Draft Submitted` and ending with `Public Record Published`.

Impacted files/features: Workflow helpers, mock data, bill detail timeline, review queue, meeting agenda, vote views, QA tests.

### 2026-05-26: Joint Review Workflow Replaced
Conflict: Earlier docs and implementation treated Luis and Jackson as joint accept/reject reviewers and required a committee report for First Reading.

Resolution: Updated docs, workflow helpers, UI, mock data, and validation to use Pro Tempore filing, Chair-only accept/reject, First Reading before committee referral, and report-required-before-Second-Reading scheduling.

Impacted files/features: `AGENTS.md`, `docs/`, `lib/workflow.js`, bill mock data, committee report mock data, review queue, bill detail, meeting agenda, validation scripts.

### 2026-05-26: Older Milestone Sequence Replaced
Conflict: Existing docs and prompts treated Milestone 1 as a full frontend prototype and Milestone 2 as local state.

Resolution: Replaced the roadmap with the requested sequence: Milestone 0 source-of-truth docs, Milestone 1 auth/roles/senators/committees, Milestone 2 bill submission/filing/Chair review, then First Reading, committee reports, agendas, voting, archive, and hardening.

Impacted files/features: `docs/06_milestones.md`, `README.md`, new prompts in `/prompts`.

### 2026-05-26: Older Prompts Superseded
Conflict: Existing prompt files may still refer to the old milestone sequence or older status labels.

Resolution: Added new reproducible prompts for Milestone 0 and Milestone 1. Future runs should use the new milestone prompts unless older prompts are intentionally revised.

Impacted files/features: `/prompts/00_milestone_0_source_of_truth.md`, `/prompts/01_milestone_1_auth_roles_senators_committees.md`, README prompt guidance.
