# ASG Senate Legislative Portal

The ASG Senate Legislative Portal is a governance operations application for the University of Arkansas Associated Student Government Senate.

It is intended to track legislation, committees, bill review, first readings, committee reports, meeting agendas, live votes, public vote records, and senator membership. It is not just a voting app.

## Current Build Status
Milestone 3 is implemented as a lightweight frontend/mock-data workflow.

The repo includes mock/current-user support, centralized roles and permissions, senator profiles, active/inactive status, committee assignments, committee confirmation onboarding, a committee directory, bill draft submission, Luis/Jackson review, rejection notes, resubmission, committee reports, First Reading completion, bill status events, and audit-log placeholders.

No meeting agenda, vote scheduling, live voting, public vote record, backend integration, database, Supabase, or production auth functionality is included in Milestone 3.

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

Expected future app structure may later include framework-specific folders:

```txt
app/
tests/
```

## Run The App
The app is dependency-free for Milestone 3. Start the local static server:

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
Use Node.js to run the Milestone 1 validation script:

```bash
npm test
```

or:

```bash
npm run validate
```

The validation checks Milestone 1 committee/permission regressions, Milestone 2 draft submission and review, and Milestone 3 committee reports and First Reading completion.

To run a specific milestone validation:

```bash
npm run validate:milestone1
npm run validate:milestone2
npm run validate:milestone3
```

## Implementation Notes
Committee report editing authority is unresolved in the product docs, so Milestone 3 keeps permissions conservative: committee chairs may submit reports only for the committee they chair, while Luis and Jackson can attach reports and complete First Reading. Admin completion remains placeholder-only unless later explicitly delegated.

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
3. Milestone 2: Bill draft submission and review
4. Milestone 3: Committee reports and First Reading
5. Milestone 4: Meeting agendas and vote scheduling
6. Milestone 5: Live voting engine and public pop-out
7. Milestone 6: Bill record and public archive
8. Milestone 7: Admin controls, audit log, and hardening

## How To Use The Docs
Use `docs/02_asg_legislative_workflow.md` as the sacred workflow file. Use `docs/03_voting_rules.md` for vote privacy, open/closed vote behavior, and result assumptions. Use `docs/08_decision_log.md` for unresolved governance questions.

If a future implementation requires a procedural assumption, update the decision log instead of silently deciding.

## How Future Codex Prompts Should Be Run
Start each milestone by telling Codex:

```txt
Read AGENTS.md and all files in /docs before coding. Follow /docs/02_asg_legislative_workflow.md as the workflow source of truth and /docs/03_voting_rules.md for voting behavior. Build only the requested milestone.
```

Then use the relevant prompt from `/prompts/`.

Milestone 1 should use:

```txt
prompts/01_milestone_1_auth_roles_senators_committees.md
```

## Milestone 0 Warning
Milestone 0 is documentation/planning only. Do not implement app features from Milestone 1 or later unless explicitly requested.
