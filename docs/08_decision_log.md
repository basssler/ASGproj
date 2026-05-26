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

## Unresolved Decisions

| Decision | Current MVP assumption | Risk if wrong | Recommended ASG confirmation source | Impacted files/features |
| --- | --- | --- | --- | --- |
| Whether Luis/Jackson both need approval or either can approve | Either Luis or Jackson may accept/reject a bill for MVP. | Workflow could approve drafts too easily or block drafts incorrectly. | Chair of Senate, Pro Tempore, ASG bylaws/procedure. | Review queue, bill status events, permissions, QA tests. |
| Exact quorum formula | Show quorum with placeholder/mock required count. | Vote validity may be misrepresented. | ASG Constitution, Senate rules, Secretary/Parliamentarian. | Voting rules, VoteSession, public pop-out, result calculation. |
| Whether Present counts toward quorum | Present counts toward quorum for MVP. | Quorum display and result validity may be wrong. | ASG voting procedure, Parliamentarian. | Voting rules, VoteRecord, quorum UI, tests. |
| Whether Abstain affects passage threshold | Abstain is recorded but does not determine passage for MVP. | Passage/failure may be calculated incorrectly. | ASG bylaws/procedure, Parliamentarian. | `lib/voting.ts`, vote results, public archive. |
| Whether senators can change votes before close | Vote changes are allowed while vote is open for MVP. | Live vote behavior may not match Senate procedure. | Chair of Senate, Pro Tempore, Parliamentarian. | Senator voting screen, VoteRecord history, audit log. |
| Whether timer expiration auto-closes vote | Timer does not auto-close vote for MVP unless explicitly implemented later. | A vote may stay open longer than procedure allows. | Chair of Senate, meeting procedure. | Live voting control panel, timer, tests. |
| Who can edit committee reports | Unresolved; treat editing as restricted until confirmed. | Reports may be edited by unauthorized users. | Committee chairs, Chair of Senate, Pro Tempore. | Committee report page, permissions, audit log. |
| Whether rejected drafts are ever public | Rejected drafts are private for MVP. | Public archive could expose sensitive draft/rejection material. | Chair of Senate, Pro Tempore, records policy. | Public archive, bill detail, review queue. |
| Whether absent senators appear in roll-call record | Unresolved; MVP can omit absent senators or mark them only after confirmation. | Public roll-call may be incomplete or misleading. | Secretary, ASG public records expectations. | Public roll-call, VoteRecord, archive. |
| What vote thresholds apply to different motion types | Simple majority where Yes greater than No for MVP. | Some motions may require different thresholds. | ASG bylaws/procedure, Parliamentarian. | VoteSession, result calculation, QA. |
| Whether live vote submitted-status should show senator names or only counts | Counts are always allowed; names may be shown only if ASG confirms. | Showing names could create pressure or violate expectations. | Chair of Senate, Pro Tempore, Parliamentarian. | Public pop-out, senator voting status, privacy tests. |
| Whether public archive publishes immediately after vote close or after admin confirmation | MVP may publish after close; admin confirmation remains recommended before production. | Public could see uncertified or incorrect results. | Secretary, Chair of Senate, records policy. | Vote close flow, PublicBillRecord, archive, audit log. |

## Milestone 0 Conflict Notes

### 2026-05-26: Older Status Names Replaced
Conflict: Existing docs and prompts used older statuses such as `Draft`, `Submitted for Review`, `Returned for Revision`, `Vote Open`, `Tabled`, and `Archived`.

Resolution: Replaced source-of-truth docs with the required lifecycle in `docs/02_asg_legislative_workflow.md`, beginning with `Draft Submitted` and ending with `Public Record Published`.

Impacted files/features: Workflow helpers, mock data, bill detail timeline, review queue, meeting agenda, vote views, QA tests.

### 2026-05-26: Older Milestone Sequence Replaced
Conflict: Existing docs and prompts treated Milestone 1 as a full frontend prototype and Milestone 2 as local state.

Resolution: Replaced the roadmap with the requested sequence: Milestone 0 source-of-truth docs, Milestone 1 auth/roles/senators/committees, Milestone 2 bill submission/review, then committee reports, agendas, voting, archive, and hardening.

Impacted files/features: `docs/06_milestones.md`, `README.md`, new prompts in `/prompts`.

### 2026-05-26: Older Prompts Superseded
Conflict: Existing prompt files may still refer to the old milestone sequence or older status labels.

Resolution: Added new reproducible prompts for Milestone 0 and Milestone 1. Future runs should use the new milestone prompts unless older prompts are intentionally revised.

Impacted files/features: `/prompts/00_milestone_0_source_of_truth.md`, `/prompts/01_milestone_1_auth_roles_senators_committees.md`, README prompt guidance.
