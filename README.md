# ASG Senate Legislative Portal

The ASG Senate Legislative Portal is a governance operations application for the University of Arkansas Associated Student Government Senate.

It tracks legislation, committees, bill review, first readings, committee reports, meeting agendas, live vote operation, public vote display, senator membership, public records, admin corrections, and audit history. It is not just a voting app.

## Current Build Status
Milestone 7 is implemented as a lightweight frontend/mock-data workflow, refactored into a page-based application structure using a client-side hash router.

The repo includes mock/current-user support, centralized roles and permissions, senator profiles, active/inactive status, committee assignments, committee confirmation onboarding, a committee directory, bill draft submission, Pro Tempore filing, Chair-only accept/reject review, rejection notes, resubmission, First Reading scheduling/completion, committee referral, committee report submission, meeting agendas, Second Reading/vote scheduling, pending/open/closed vote sessions, senator vote casting, vote result calculation, public pop-out open/closed display, public bill record publication, searchable public archive/detail views, Admin-only correction flows, workflow exception scanning, bill status events, and audit-log placeholders.

No backend integration, database, Supabase, production auth, UARK SSO, real-time infrastructure, full public-record editing, or full admin correction workflow is included in Milestone 7.

## Repo Structure
```txt
AGENTS.md
README.md
assets/reference/          Stitch reference screenshots
components/                Static frontend rendering modules
docs/                      Product source-of-truth files
index.html                 Static app entry point
lib/                       Mock data, current user helper, permissions
main.js                    Browser boot script
prompts/                   Reproducible Codex milestone prompts
scripts/                   Validation scripts
styles.css                 Stitch-aligned institutional styling
stitch_output/             Raw Stitch screen output
types/                     Shared TypeScript interface definitions
```

## Run The App
The app is dependency-free. Start the local static server:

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

The validation checks Milestone 1 committee/permission regressions, Milestone 2 filing and Chair review, Milestone 3 First Reading and committee referral, Milestone 4 meeting agenda / Second Reading vote scheduling, Milestone 5 live voting / public pop-out behavior, Milestone 6 public record publication/archive behavior, and Milestone 7 admin correction/audit hardening.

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

## Implementation Notes
The corrected procedure is:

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
