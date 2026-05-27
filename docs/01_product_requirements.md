# Product Requirements

## MVP Scope
The MVP is a frontend/mock-data product that demonstrates the ASG Senate legislative workflow from senator onboarding through vote preparation. Live voting, public vote records, and public archive work remain later milestones.

It should cover:

- Senator profile setup and assigned committee confirmation
- Committee directory with chairs, members, active legislation, and reports
- Bill draft submission
- Pro Tempore bill filing
- Chair of Senate review with accept or reject decisions
- Rejection notes and resubmission path
- First Reading scheduling and completion without a committee report requirement
- Committee referral after First Reading
- Committee report submission before Second Reading
- Meeting agenda and Second Reading/vote scheduling
- Pending vote-session shell creation only
- Audit-log placeholders for sensitive actions

## Out Of Scope For Current MVP Pass
- Production University SSO
- Production database and realtime backend
- Supabase integration
- Automated document parsing
- Full minutes generation
- Complex parliamentary automation
- Live voting
- Senator vote casting
- Public pop-out vote display
- Closed vote totals and public roll-call record
- Public bill archive
- Full admin correction flows
- Final legal/procedural interpretation of ASG rules
- Any workflow that contradicts `docs/02_asg_legislative_workflow.md`

## Roles

### Senator
Can confirm their profile and assigned committee, submit bill drafts, and view legislation.

### Committee Chair
Can view committee members, active committee legislation, and submit committee reports for the committee they chair after referral.

### Chair of Senate
Reviews filed drafts, accepts drafts for First Reading, rejects drafts with notes, schedules First Reading, marks First Reading complete, refers bills to committee, and schedules Second Reading/vote after a committee report is submitted.

### Pro Tempore
Receives/files submitted bills and may view filing/review context. The Pro Tempore does not accept or reject bills for First Reading in the MVP.

### Admin
Can view placeholders for future correction flows. Sensitive correction functionality requires explicit audited flows in a later milestone.

### Public Viewer
Can view public-safe records only. Public viewers cannot access private drafts, rejection notes, open-vote totals, vote controls, or admin controls.

## Permission Matrix

| Capability | Senator | Committee Chair | Chair of Senate | Pro Tempore | Admin | Public Viewer |
| --- | --- | --- | --- | --- | --- | --- |
| Confirm own assigned committee | Yes | Yes | Yes | Yes | Admin correction later | No |
| Submit bill draft | Yes | Yes | Yes | Yes | Optional on behalf later | No |
| File submitted bill | No | No | No | Yes | If explicitly delegated later | No |
| Accept/reject for First Reading | No | No | Yes | No | If explicitly delegated later | No |
| Add rejection notes | No | No | Yes | No | If explicitly delegated later | No |
| Schedule First Reading | No | No | Yes | No | If explicitly delegated later | No |
| Complete First Reading | No | No | Yes | No | If explicitly delegated later | No |
| Refer to committee | No | No | Yes | No | If explicitly delegated later | No |
| Submit committee report | If committee chair by assignment | If assigned committee chair | If assigned committee chair | If assigned committee chair | If explicitly delegated later | No |
| Schedule Second Reading/vote | No | No | Yes | No | If explicitly delegated later | No |
| Open/close vote | Later milestone | Later milestone | Later milestone | Later milestone | Later milestone | No |
| Cast vote | Later milestone | Later milestone | Later milestone | Later milestone | Later milestone | No |

## Core Features
- Authentication and role scaffolding
- Senator profiles with active/inactive status
- Committee assignments confirmed during onboarding
- Committee directory
- Bill draft submission
- Bill lifecycle state machine
- Pro Tempore filing queue
- Chair review queue
- Rejection notes and resubmission handling
- First Reading agenda scheduling and completion
- Committee referral
- Committee report submission
- Meeting agenda
- Second Reading/vote scheduling
- Pending vote-session shell only
- Audit log placeholders for sensitive actions

## Public vs Private Data Rules

### Public Data
- Published bill title, number, sponsor, committee, and public-safe status
- Committee names, chairs, and members
- Meeting agenda items intended for public display

### Private Data
- Rejected drafts
- Rejection notes
- Draft versions not accepted for public workflow
- Open vote totals in later milestones
- Individual vote choices in later milestones
- Admin correction forms and internal notes
- Audit log details that should remain internal unless later approved

## Non-Negotiable Constraints
- Committee onboarding must say `Confirm Assigned Committee`.
- Committee onboarding must say `Confirm the committee you have already been assigned to.`
- The app must not say `Apply for a committee`, `Choose your committee`, or `Request committee placement`.
- Pro Tempore filing must be represented.
- Only the Chair of Senate accepts or rejects for First Reading in the MVP.
- Rejection requires notes.
- Rejected drafts are private for MVP.
- First Reading does not require a committee report.
- Committee report is required before Second Reading/vote scheduling.
- Committee recommendations must be Pass, Pass with Amendments, Do Not Pass, or Hold.
- Scheduled vote shells must not open voting.
- Workflow statuses must stay consistent with `docs/02_asg_legislative_workflow.md`.
- Governance assumptions must be logged in `docs/08_decision_log.md`.
