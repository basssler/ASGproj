# ASG Senate Legislative Portal

## First-meeting release

The local release now includes ordinary legislative voting, officer attendance, restricted Chair tie ballots, manual close, Chair-certified public records, versioned corrections, HttpOnly sessions, and local roster/invitation tools. Render Free configuration is prepared. **It is not yet connected or deployed for official use.** Start with [the first-meeting launch checklist](docs/13_first_meeting_launch.md); cloud/security/roster/rehearsal gates remain. Earlier milestone summaries describe the pre-voting base.

The ASG Senate Legislative Portal is a governance operations application for the University of Arkansas Associated Student Government Senate.

It tracks legislation, committees, bill review, first readings, committee reports, meeting agendas, live vote operation, public vote display, senator membership, public records, admin corrections, and audit history. It is not just a voting app.

## Current Build Status
The repository contains a Milestone 7 static demonstration and a separate Supabase-backed pre-voting pilot implementation. The pilot retains Express and the existing institutional interface; PostgreSQL migrations enforce authorized workflow transitions and atomic audit records. Supabase Auth replaces caller-provided actor IDs. See the [Supabase pilot runbook](docs/12_supabase_pilot_runbook.md) for setup, readiness, backup/restore, and deployment.

The static demonstration includes mock/current-user support, centralized roles and permissions, senator profiles, active/inactive status, committee assignments, committee confirmation onboarding, a committee directory, bill draft submission, Pro Tempore filing, Chair-only accept/reject review, rejection notes, resubmission, First Reading scheduling/completion, committee referral, committee report submission, meeting agendas, Second Reading/vote scheduling, pending/open/closed vote sessions, senator vote casting, vote result calculation, public pop-out open/closed display, public bill record publication, searchable public archive/detail views, Admin-only correction flows, workflow exception scanning, bill status events, and audit-log placeholders.

The pilot supports persistent pre-voting legislation, revisions, committee reports, meetings/agendas, server-controlled eligibility/roles, and public reads of accepted copies and published agendas. It ends at a pending vote-session shell. Live voting, ballot submission, real-time transport, and final vote publication are disabled in the pilot. The older SQLite modules remain historical prototype/test code and are not the pilot server.

No remote Supabase project or connection, SMTP provider, public application host, UARK SSO, university IT approval, or paid service has been configured or verified by this local implementation. Supabase setup does not host the Express application. Local checks and hosted pilot acceptance are separate; complete the runbook before using real operational records.

## Repo Structure
```txt
AGENTS.md
README.md
assets/reference/          Stitch reference screenshots
api/                       Express pilot, Supabase adapter, historical prototype modules
components/                Static frontend rendering modules
docs/                      Product source-of-truth files
index.html                 Static app entry point
lib/                       Mock data, current user helper, permissions
main.js                    Browser boot script
prompts/                   Reproducible Codex milestone prompts
scripts/                   Validation scripts
supabase/migrations/       Version-controlled PostgreSQL schema and workflow RPCs
supabase/                  Isolated development/test fixtures and configuration
styles.css                 Stitch-aligned institutional styling
stitch_output/             Raw Stitch screen output
types/                     Shared TypeScript interface definitions
```

## Run The Static Demonstration
Install the lockfile dependencies using a supported Node version with `npm ci`. Start the local static server:

```bash
npm start
```

Then open:

```txt
http://localhost:4173
```

Use the example current-user selector to test:

- Senator
- Committee Chair
- Chair of Senate
- Pro Tempore
- Admin
- Public Viewer
- Inactive senator

Those identities and records are demonstration data. A refresh resets the static demonstration.

## Run The Supabase Pilot

For a credential-free local review of the actual pilot interface and SQL, follow the [isolated fixture server instructions](docs/12_supabase_pilot_runbook.md#local-review). It uses simulated login and in-memory PostgreSQL at `http://127.0.0.1:4317`; it is never an operational deployment.

Prepare an explicitly authorized Supabase test project using the [runbook](docs/12_supabase_pilot_runbook.md). Copy `.env.example` to an ignored local `.env` and fill the server configuration, then run:

```bash
npm run pilot
```

For a host that injects environment variables, use `npm run api`. The pilot server supplies its own interface from the API origin. It does not use the demonstration role selector or seed real records from mock data. Database credentials and privileged Supabase keys are for maintainer tooling only, never the frontend or application runtime.

## Run Validation
Run the full validation suite:

```bash
npm test
```

or:

```bash
npm run validate
```

You can also run the page-based routing validation script specifically:

```bash
node scripts/validate-page-architecture.js
```

The validation checks the existing frontend milestones and the new pilot API/database contract. Tests of Milestones 5–7 validate the static voting/publication prototype; passing those tests does not enable production voting. Local PostgreSQL-engine tests use PGlite and isolated Auth scaffolding/fixtures. They do not establish a working hosted Supabase project; real Auth, PostgREST, separate-connection races, SMTP, and remote restore checks are in the runbook.

To run a specific milestone validation:

```bash
npm run validate:milestone1
npm run validate:milestone2
npm run validate:milestone3
npm run validate:milestone4
npm run validate:milestone5
npm run validate:milestone6
npm run validate:milestone7
```

## Static Demonstration Notes
The corrected procedure demonstrated by the original frontend is:

1. Senator submits a bill draft.
2. Pro Tempore receives/files the bill.
3. Chair of Senate accepts or rejects for First Reading.
4. First Reading is scheduled and completed without requiring a committee report.
5. Chair refers the bill to committee after First Reading.
6. Committee chair submits a report before Second Reading.
7. Chair schedules Second Reading/vote only after report submission.
8. Scheduling creates a pending vote-session shell.
9. The Chair of Senate can open and close the vote session in Milestone 5.
10. Active eligible senators can cast or change Yes, No, Abstain, and Present votes while open.
11. Public pop-out display hides vote totals and choices while open, then reveals final totals and roll-call after close.
12. Authorized publication creates a PublicBillRecord, moves the bill to Public Record Published, and adds status/audit placeholders.
13. Public archive and detail views show only published public-safe final records.
14. Admin-only correction placeholders require reasons and append audit entries.
15. Workflow exception scanning surfaces inconsistent mock states without silently fixing them.

Milestone 7 uses local/mock state only. A page refresh resets in-browser actions back to the module defaults.

## Source-Of-Truth Docs
Read these before coding:

- `docs/00_project_context.md`
- `docs/01_product_requirements.md`
- `docs/02_asg_legislative_workflow.md`
- `docs/03_voting_rules.md`
- `docs/04_data_model.md`
- `docs/05_ui_screen_spec.md`
- `docs/06_milestones.md`
- `docs/07_qa_test_plan.md`
- `docs/08_decision_log.md`
- `docs/09_stitch_design_system.md`
- `docs/10_stitch_reference_audit.md`
- `docs/11_backend_readiness_handoff.md`
- `docs/12_supabase_pilot_runbook.md`

When documents conflict, follow the source-of-truth order in `AGENTS.md`.

## Milestone Roadmap
1. Milestone 0: Source of truth docs
2. Milestone 1: Auth, roles, senators, committees
3. Milestone 2: Bill draft submission, filing, and Chair review
4. Milestone 3: First Reading and committee referral
5. Milestone 4: Meeting agendas and Second Reading/vote scheduling
6. Milestone 5: Live voting engine and public pop-out
7. Milestone 6: Bill record and public archive
8. Milestone 7: Admin controls, audit log, and hardening

## How Future Codex Prompts Should Be Run
Start each milestone by telling Codex:

```txt
Read AGENTS.md and all files in /docs before coding. Follow /docs/02_asg_legislative_workflow.md as the workflow source of truth and /docs/03_voting_rules.md for voting behavior. Build only the requested milestone.
```
