# Milestones

Build one milestone at a time. Do not build later milestone features during earlier milestones unless explicitly requested.

## Milestone 0: Source Of Truth Docs
Goal: Audit, normalize, and complete the project documentation.

Scope: `docs/00_project_context.md` through `docs/08_decision_log.md`, `AGENTS.md`, `README.md`, and reproducible prompts.

Out-of-scope: App features, UI implementation, live voting functionality, backend integration.

Acceptance criteria: Required files exist, workflow state machine is complete, voting privacy rules are explicit, decision log captures unresolved ASG rules, README explains Milestone 0 status.

QA tests: Check required files, check required statuses, check committee wording, check Luis/Jackson references, check open-vote privacy language.

Files likely touched: `docs/`, `AGENTS.md`, `README.md`, `prompts/`.

Definition of done: Future milestones can read docs and build without inventing governance rules.

## Milestone 1: Auth, Roles, Senators, Committees
Goal: Build the identity, role, senator profile, and committee foundation.

Scope: Auth scaffolding if not present, mock/current user handling, role system, senator profiles, active/inactive status, committee assignments, committee confirmation onboarding, committee directory, permission helpers, basic tests.

Out-of-scope: Bill submission, bill review, voting, public vote records.

Acceptance criteria: Senators confirm assigned committees; app never asks senators to apply for committees; inactive status is represented; role-gated UI exists; committee directory shows name, chair, members, active legislation placeholder, and reports placeholder.

QA tests: Committee wording test, inactive senator permission test, role visibility test, empty committee state test.

Files likely touched: `app/`, `components/`, `lib/mock/`, `lib/permissions.ts`, `types/`, tests.

Definition of done: The app has a reliable senator/committee foundation for later legislative workflows.

## Milestone 2: Bill Draft Submission And Review
Goal: Implement draft submission and Luis/Jackson review using mock/local data.

Scope: Bill submission form, bill detail draft view, review queue, accept for First Reading, reject for revision with required notes, resubmission flow, bill status events.

Out-of-scope: Committee report editing, First Reading completion, vote scheduling, live voting.

Acceptance criteria: Drafts route to Luis/Jackson; either Luis or Jackson may accept/reject for MVP; rejection requires notes; rejected drafts remain private; every accept/reject action is logged.

QA tests: Submit draft, reject without notes fails, reject with notes succeeds, resubmit returns to review, accept moves to Accepted for First Reading, unauthorized reviewer blocked.

Files likely touched: `components/legislation/`, `components/review/`, `lib/mock/bills.ts`, `lib/workflow.ts`, tests.

Definition of done: A bill can move from Draft Submitted to Accepted for First Reading or Rejected for Revision and back through Resubmitted.

## Milestone 3: Committee Reports And First Reading
Goal: Attach committee reports and complete First Reading.

Scope: Committee report page, report status, First Reading agenda section, transition to First Reading Completed.

Out-of-scope: Vote scheduling and live voting.

Acceptance criteria: First Reading cannot complete without a committee report reference; bill timeline shows report and First Reading; public/private report visibility is clear.

QA tests: Missing report blocks completion, report attaches correctly, unauthorized edit blocked, public-safe report view hides private notes.

Files likely touched: `components/committees/`, `components/meetings/`, `lib/mock/committee-reports.ts`, `lib/workflow.ts`, tests.

Definition of done: Accepted bills can complete First Reading with committee report context.

## Milestone 4: Meeting Agendas And Vote Scheduling
Goal: Schedule votes at meetings after First Reading.

Scope: Meeting agenda page, agenda sections, scheduled vote items, motion text, link exact bill revision to vote session draft.

Out-of-scope: Casting votes, public pop-out totals, realtime backend.

Acceptance criteria: Bills can move from First Reading Completed to Scheduled for Vote; scheduled vote references meeting, motion text, and bill revision; agenda has empty/error states.

QA tests: Cannot schedule non-eligible bill, scheduled vote appears on agenda, motion text required, wrong-version mismatch detected.

Files likely touched: `components/meetings/`, `components/voting/`, `lib/mock/meetings.ts`, `lib/mock/agenda-items.ts`, tests.

Definition of done: The app can prepare a vote without opening live voting.

## Milestone 5: Live Voting Engine And Public Pop-Out
Goal: Implement live voting behavior and public display rules.

Scope: Vote open/close, senator voting screen, vote choices, submitted count, quorum display, timer, public pop-out open and closed states, result calculation.

Out-of-scope: Production realtime backend, final ASG threshold rules beyond MVP assumptions.

Acceptance criteria: Open public pop-out hides totals and choices; closed vote reveals totals and roll-call; inactive senators cannot vote; one current vote per senator; closed records lock.

QA tests: Cast each vote choice, change vote while open, close vote locks records, public open view hides totals, public closed view reveals totals, inactive senator blocked.

Files likely touched: `components/voting/`, `lib/voting.ts`, `lib/mock/vote-sessions.ts`, `lib/mock/vote-records.ts`, tests.

Definition of done: A scheduled vote can be opened, voted on, closed, calculated, and displayed publicly without violating privacy.

## Milestone 6: Bill Record And Public Archive
Goal: Publish final bill records and searchable public archive.

Scope: Public archive, public bill detail, final result attachment, roll-call publication, search/filter states.

Out-of-scope: Advanced analytics, automated minutes generation.

Acceptance criteria: Public archive shows published records only; rejected private drafts are hidden; closed vote totals and roll-call appear; final result attaches to bill.

QA tests: Public cannot view rejected draft, search works, closed record visible, unpublished record hidden, roll-call fields render.

Files likely touched: `app/public/`, `components/public/`, `lib/mock/public-records.ts`, tests.

Definition of done: Public users can find defensible final legislative records.

## Milestone 7: Admin Controls, Audit Log, And Hardening
Goal: Add correction flows, audit log coverage, and production-readiness checks.

Scope: Admin dashboard, correction forms, audit log display, workflow exception handling, permission hardening, regression suite.

Out-of-scope: Large new product features not already proven.

Acceptance criteria: Sensitive actions require reason; audit logs are created; permissions are enforced consistently; regression tests cover core workflow and voting privacy.

QA tests: Committee correction audit, vote correction audit, rejected draft privacy, unauthorized admin action blocked, workflow status regression, open vote totals hidden regression.

Files likely touched: `components/admin/`, `lib/audit.ts`, `lib/permissions.ts`, tests.

Definition of done: The prototype is hardened enough to evaluate backend integration.
