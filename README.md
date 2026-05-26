# ASG Senate Legislative Portal

The ASG Senate Legislative Portal is a governance operations application for the University of Arkansas Associated Student Government Senate.

It is intended to track legislation, committees, bill review, first readings, committee reports, meeting agendas, live votes, public vote records, and senator membership. It is not just a voting app.

## Current Build Status
Milestone 0 is documentation and planning only.

No app features, live voting functionality, backend integration, or production auth have been built as part of Milestone 0.

## Repo Structure
```txt
AGENTS.md
README.md
assets/reference/          Stitch reference screenshots
docs/                      Product source-of-truth files
prompts/                   Reproducible Codex milestone prompts
stitch_output/             Raw Stitch screen output
```

Expected future app structure may include:

```txt
app/
components/
lib/
types/
tests/
```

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
