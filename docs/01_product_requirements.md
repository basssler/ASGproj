# Product Requirements

## MVP Scope
The MVP is a frontend/mock-data product that demonstrates the ASG Senate legislative workflow from senator onboarding through public vote record publication.

It should cover:

- Senator profile setup and assigned committee confirmation
- Committee directory with chairs, members, active legislation, and reports
- Bill draft submission
- Luis/Jackson review with accept or reject decisions
- Rejection notes and resubmission path
- First Reading with committee report
- Meeting agenda and vote scheduling
- Live voting states
- Public pop-out vote display
- Closed vote totals and public roll-call record
- Public bill archive
- Admin correction and audit-log concepts

## Out Of Scope For MVP
- Production University SSO
- Production database and realtime backend
- Supabase integration
- Automated document parsing
- Full minutes generation
- Complex parliamentary automation
- Multi-year analytics
- Cryptographic or blockchain voting
- Final legal/procedural interpretation of ASG rules
- Any workflow that contradicts `docs/02_asg_legislative_workflow.md`

## Roles

### Senator
Can confirm their profile and assigned committee, submit bill drafts, view legislation, and vote when active and eligible.

### Committee Chair
Can view committee members, active committee legislation, and committee reports. Editing committee reports is an unresolved decision and must be confirmed before production.

### Chair of Senate
Luis can review submitted drafts, accept drafts for First Reading, reject drafts with notes, and perform authorized Senate operations.

### Pro Tempore
Jackson can review submitted drafts, accept drafts for First Reading, reject drafts with notes, and perform authorized Senate operations.

### Admin
Can correct senator status, committee assignment, bill metadata, and vote records only through explicit correction flows that create audit log entries.

### Public Viewer
Can view public records only. Public viewers cannot access private drafts, rejection notes, open-vote totals, or admin controls.

## Permission Matrix

| Capability | Senator | Committee Chair | Chair of Senate | Pro Tempore | Admin | Public Viewer |
| --- | --- | --- | --- | --- | --- | --- |
| Confirm own assigned committee | Yes | Yes | Yes | Yes | Admin correction | No |
| Submit bill draft | Yes | Yes | Yes | Yes | Optional on behalf | No |
| View own rejected draft notes | Sponsor/co-sponsors | If sponsor/co-sponsor | Yes | Yes | Yes | No |
| Accept/reject draft | No | No | Yes | Yes | If explicitly delegated | No |
| Add rejection notes | No | No | Yes | Yes | If explicitly delegated | No |
| View committee directory | Yes | Yes | Yes | Yes | Yes | Public-safe fields |
| Create/edit committee report | Unresolved | Unresolved | Unresolved | Unresolved | Unresolved | No |
| Schedule vote | No | No | Unresolved | Unresolved | Unresolved | No |
| Open/close vote | No | No | Unresolved | Unresolved | Unresolved | No |
| Cast vote | Active eligible senators only | Active eligible senators only | If senator and eligible | If senator and eligible | If senator and eligible | No |
| View open vote submitted status | Yes | Yes | Yes | Yes | Yes | Public-safe status only |
| View open vote totals | No | No | No | No | No | No |
| View closed vote totals | Yes | Yes | Yes | Yes | Yes | Yes |
| Correct closed vote record | No | No | No | No | Yes, with audit log | No |

## Core Features
- Authentication and role scaffolding
- Senator profiles with active/inactive status
- Committee assignments confirmed during onboarding
- Committee directory
- Bill draft submission
- Bill lifecycle state machine
- Luis/Jackson review queue
- Rejection notes and resubmission handling
- Committee reports
- Meeting agenda
- Vote scheduling
- Live voting
- Public pop-out vote window
- Public bill archive
- Public roll-call records
- Audit log for sensitive actions

## Public vs Private Data Rules

### Public Data
- Published bill title, number, sponsor, committee, and public status
- Committee names, chairs, and members
- Meeting agenda items intended for public display
- Closed vote totals
- Public roll-call records after vote close
- Final bill result after vote close/publication

### Private Data
- Rejected drafts
- Rejection notes
- Draft versions not accepted for public workflow
- Open vote totals
- Individual vote choices while voting is open
- Admin correction forms and internal notes
- Audit log details that should remain internal unless later approved

## Non-Negotiable Constraints
- Committee onboarding must say `Confirm Assigned Committee`.
- Committee onboarding must say `Confirm the committee you have already been assigned to.`
- The app must not say `Apply for a committee`, `Choose your committee`, or `Request committee placement`.
- Draft review must reference Luis, Chair of Senate, and Jackson, Pro Tempore.
- Rejection requires notes.
- Rejected drafts are private for MVP.
- Public vote totals must be hidden while voting is open.
- Individual vote choices must be hidden while voting is open.
- Closed vote records are immutable unless an admin correction flow creates an audit log entry.
- Workflow statuses must stay consistent with `docs/02_asg_legislative_workflow.md`.
- Governance assumptions must be logged in `docs/08_decision_log.md`.
