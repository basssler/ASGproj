# AGENTS.md

## Project
ASG Senate Legislative Portal

## Purpose
Build a clean, professional web application for ASG Senate at the University of Arkansas to track legislation, confirm committee membership, manage bill review, organize meeting agendas, prepare votes, run live votes in a later milestone, and publish public voting records after votes close.

This is a governance operations tool, not a generic SaaS dashboard and not just a voting app.

## Source-Of-Truth Order
When requirements conflict, use this order:

1. `/docs/02_asg_legislative_workflow.md`
2. `/docs/03_voting_rules.md`
3. `/docs/01_product_requirements.md`
4. `/docs/05_ui_screen_spec.md`
5. `/docs/09_stitch_design_system.md`
6. Stitch reference screenshots in `/assets/reference/`

Do not invent workflows that conflict with the documented ASG process.

## Core Product Principles
1. Keep the interface simple, professional, and official.
2. Prioritize procedural accuracy over flashy features.
3. Preserve auditability for legislation, votes, and admin decisions.
4. Make public records clear, searchable, and defensible.
5. Build incrementally by milestone.
6. If rules are unclear, document the assumption in `/docs/08_decision_log.md`.
7. Start with frontend/mock data before backend integration.

## Required Legislative Workflow
1. Senator submits a bill draft.
2. The Pro Tempore receives/files the bill.
3. The Chair of Senate accepts or rejects the bill for First Reading.
4. Rejected drafts return for revision with notes.
5. Accepted bills are scheduled for First Reading.
6. First Reading may be completed without a committee report.
7. After First Reading, the Chair of Senate refers the bill to a standing committee.
8. The committee reviews the legislation.
9. The committee chair submits/delivers the committee report before Second Reading.
10. The bill can only be scheduled for Second Reading/vote after the committee report is submitted.
11. Live voting, vote totals, public pop-out, and roll-call records are later milestones.

## Required Status Machine
Use the statuses in `/docs/02_asg_legislative_workflow.md`:

- Draft Submitted
- Filed by Pro Tempore
- Under Chair Review
- Rejected for Revision
- Resubmitted
- Accepted for First Reading
- Scheduled for First Reading
- First Reading Completed
- Referred to Committee
- Committee Report Pending
- Committee Report Submitted
- Scheduled for Second Reading / Vote
- Live Vote Open
- Vote Closed
- Passed
- Failed
- Other Final Result
- Public Record Published

Keep mock data, UI labels, tests, and status helpers consistent with this list.

## Committee Rule
Senators already know their assigned committee before using the portal.

The app must say:

- `Confirm Assigned Committee`
- `Confirm the committee you have already been assigned to.`

The app must not say:

- `Apply for a committee`
- `Choose your committee`
- `Request committee placement`

For the MVP, senators may select their known assigned committee during onboarding. Admins must be able to correct it later.

## Live Voting Rule
Live voting is out of scope until the live voting milestone.

During an open vote in that later milestone:

- Internal senator view shows vote buttons and live vote status.
- Public pop-out view shows quorum, timer, vote status, and votes submitted.
- Public pop-out view must not show Yes/No/Abstain/Present totals.
- Public pop-out view must not show how any senator voted.

After vote closes:

- Reveal final totals.
- Show final result.
- Show public roll-call record.
- Lock vote records unless an explicit admin correction is logged.

## Development Rules
- Build one milestone at a time.
- Do not build later milestone features during earlier milestones unless explicitly requested.
- Do not invent governance rules silently.
- Update `/docs/08_decision_log.md` when assumptions are made.
- Preserve vote privacy while live vote is open.
- Enforce permissions server-side when backend functionality exists.
- Keep the workflow state machine consistent across docs, UI, mock data, and tests.
- Add QA tests for every workflow change.
- Do not expose rejected private drafts publicly.
- Do not reveal vote totals before vote close.
- Do not skip audit logs for sensitive actions.
- Keep components modular.
- Centralize workflow statuses and mock data.
- Use clear entity names: User, SenatorProfile, Committee, CommitteeMembership, Bill, BillRevision, BillStatusEvent, CommitteeReport, Meeting, AgendaItem, VoteSession, VoteRecord, PublicBillRecord, AuditLog.
- Include loading, empty, and error states where reasonable.
- Use accessible labels and readable contrast.
- Keep mock data realistic and aligned with ASG workflow.

## UI Style
Use the Stitch design as the primary visual reference:

- Public Sans typography
- Deep maroon primary color
- White cards
- Charcoal text
- Light gray background
- Subtle borders
- Rounded cards
- Minimal shadows
- Institutional/government dashboard feel

Avoid:

- Neon colors
- Startup gimmick visuals
- Cluttered charts
- Decorative graphics that do not serve the workflow

## Validation Before Each Milestone Is Complete
- App compiles if implementation code exists.
- Type checks pass if configured.
- Committee onboarding says `Confirm Assigned Committee`.
- Bill review represents Pro Tempore filing and Chair-only accept/reject.
- First Reading no longer requires a committee report.
- Committee report is required before Second Reading/vote scheduling.
- Public vote totals are hidden while voting is open in later voting milestones.
- Closed vote shows final totals and public record in later public-record milestones.
- Bill status pipeline follows `/docs/02_asg_legislative_workflow.md`.
- Sensitive actions create audit records or documented audit placeholders.
- UI stays simple and professional.
