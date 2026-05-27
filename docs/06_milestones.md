# Milestones

Build one milestone at a time. Do not build later milestone features during earlier milestones unless explicitly requested.

## Milestone 0: Source Of Truth Docs
Goal: Audit, normalize, and complete the project documentation.

Scope: `docs/00_project_context.md` through `docs/08_decision_log.md`, `AGENTS.md`, `README.md`, and reproducible prompts.

## Milestone 1: Auth, Roles, Senators, Committees
Goal: Build the identity, role, senator profile, and committee foundation.

Scope: Mock/current user handling, role system, senator profiles, active/inactive status, committee assignments, committee confirmation onboarding, committee directory, permission helpers, and basic tests.

Out-of-scope: Bill submission, bill review, voting, public vote records.

## Milestone 2: Bill Draft Submission, Filing, And Chair Review
Goal: Implement draft submission, Pro Tempore filing, and Chair of Senate review using mock/local data.

Scope: Bill submission form, bill detail draft view, filing/review queue, Pro Tempore filing, Chair accept for First Reading, Chair reject for revision with required notes, resubmission flow, bill status events, and audit placeholders.

Out-of-scope: Committee referral, committee report submission, First Reading completion, Second Reading/vote scheduling, live voting.

Acceptance criteria: Drafts are submitted, Pro Tempore can file, Chair of Senate can accept/reject, Pro Tempore cannot accept/reject, rejection requires notes, rejected drafts remain private, every sensitive action is logged.

## Milestone 3: First Reading And Committee Referral
Goal: Schedule and complete First Reading, then refer bills to committee.

Scope: First Reading agenda placement, First Reading completion, Chair referral to standing committee, Committee Report Pending state, updated bill detail/timeline.

Out-of-scope: Requiring committee report for First Reading, Second Reading/vote scheduling, live voting.

Acceptance criteria: Accepted bills can be scheduled for First Reading, First Reading can complete without a committee report, Chair can refer after First Reading, report-pending status blocks Second Reading/vote scheduling.

## Milestone 4: Meeting Agendas And Vote Scheduling
Goal: Build meeting agenda functionality and schedule bills up to Second Reading/vote preparation.

Scope: Meeting agenda page, agenda sections, First Reading items, Committee Report items, Second Readings / Scheduled Votes items, motion text, exact bill revision, committee report reference, and pending vote-session shell.

Out-of-scope: Casting votes, opening votes, public pop-out display, vote totals, roll-call records, realtime backend.

Acceptance criteria: Bills can move from Committee Report Submitted to Scheduled for Second Reading / Vote; scheduled vote references meeting, motion text, exact bill revision, and committee report; agenda has empty states; pending vote shell is created but not opened.

## Milestone 5: Live Voting Engine And Public Pop-Out
Goal: Implement live voting behavior and public display rules.

Scope: Vote open/close, senator voting screen, vote choices, submitted count, quorum display, timer, public pop-out open and closed states, result calculation.

Out-of-scope: Production realtime backend, final ASG threshold rules beyond confirmed assumptions.

## Milestone 6: Bill Record And Public Archive
Goal: Publish final bill records and searchable public archive.

Scope: Public archive, public bill detail, final result attachment, roll-call publication, search/filter states.

## Milestone 7: Admin Controls, Audit Log, And Hardening
Goal: Add correction flows, audit log coverage, and production-readiness checks.

Scope: Admin dashboard, correction forms, audit log display, workflow exception handling, permission hardening, regression suite.
