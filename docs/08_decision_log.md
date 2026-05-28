# Decision Log

Use this file to record product decisions and unresolved assumptions so Codex and future contributors do not guess.

## Confirmed Decisions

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

### 2026-05-27: Milestone 5 Mock Quorum Roll
Decision: Mock meeting quorum is set to two senators, representing one-half of the four active voting-eligible mock senator profiles.

Reason: The Standing Rules anchor requires one-half of senators on roll. The current mock roll has four active eligible senator profiles, so the documented mock equivalent is two.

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
| Whether Abstain affects passage threshold | Abstain is recorded but does not determine passage for MVP. | Passage/failure may be calculated incorrectly. | ASG bylaws/procedure, Parliamentarian. | `lib/voting.ts`, vote results, public archive. |
| Whether senators can change votes before close | Vote changes are allowed while vote is open for MVP. | Live vote behavior may not match Senate procedure. | Chair of Senate, Pro Tempore, Parliamentarian. | Senator voting screen, VoteRecord history, audit log. |
| Whether timer expiration auto-closes vote | Timer does not auto-close vote for MVP unless explicitly implemented later. | A vote may stay open longer than procedure allows. | Chair of Senate, meeting procedure. | Live voting control panel, timer, tests. |
| Whether committee reports can be edited after submission | Submitted reports are treated as final for Milestone 4. | Reports may need a revision/correction process. | Committee chairs, Chair of Senate, Pro Tempore. | Committee report page, permissions, audit log. |
| Whether rejected drafts are ever public | Rejected drafts are private for MVP. | Public archive could expose sensitive draft/rejection material. | Chair of Senate, Pro Tempore, records policy. | Public archive, bill detail, review queue. |
| Whether absent senators appear in roll-call record | Unresolved; MVP can omit absent senators or mark them only after confirmation. | Public roll-call may be incomplete or misleading. | Secretary, ASG public records expectations. | Public roll-call, VoteRecord, archive. |
| What vote thresholds apply to different motion types | Simple majority where Yes greater than No for MVP. | Some motions may require different thresholds. | ASG bylaws/procedure, Parliamentarian. | VoteSession, result calculation, QA. |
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
