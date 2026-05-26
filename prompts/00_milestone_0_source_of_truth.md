# Milestone 0 Prompt: Source Of Truth Docs

You are working inside an existing repo for the ASG Senate Legislative Portal.

This is Milestone 0 only.

Do not build app features yet.
Do not create live voting functionality yet.
Do not modify UI code unless needed to document or reference existing structure.
Do not delete assets, stitch_output, existing docs, AGENTS.md, or README.md.

Your job is to audit, normalize, and complete the project source-of-truth files so future milestones can be built cleanly.

Project context:
The product is an ASG Senate Legislative Portal for the University of Arkansas. It is not just a voting app. It is a Senate operating layer that tracks legislation, committees, bill review, first readings, committee reports, meeting agendas, live votes, public vote records, and senator membership.

Reference the ASG Senate System Design conversation/content as the source of truth for exact product logic, workflow, data model expectations, UI expectations, milestones, and QA standards.

Existing repo context:
The repo already contains some combination of:

- `/assets`
- `/docs`
- `/prompts`
- `/stitch_output`
- `/AGENTS.md`
- `/README.md`

First, inspect the existing repo structure and summarize what currently exists.

Then complete Milestone 0 by creating or updating:

- `/docs/00_project_context.md`
- `/docs/01_product_requirements.md`
- `/docs/02_asg_legislative_workflow.md`
- `/docs/03_voting_rules.md`
- `/docs/04_data_model.md`
- `/docs/05_ui_screen_spec.md`
- `/docs/06_milestones.md`
- `/docs/07_qa_test_plan.md`
- `/docs/08_decision_log.md`
- `/AGENTS.md`
- `/README.md`
- `/prompts/00_milestone_0_source_of_truth.md`
- `/prompts/01_milestone_1_auth_roles_senators_committees.md`

If any of these files already exist, read them first, preserve useful content, then update them to match the ASG Senate System Design. If there is a conflict, prefer the ASG Senate System Design and note the conflict in `/docs/08_decision_log.md`.

Core legislative workflow:

1. Senator submits a bill draft.
2. Draft goes to Luis, Chair of Senate, and Jackson, Pro Tempore.
3. Luis/Jackson accept or reject the bill.
4. If rejected, it returns for revision with notes.
5. If accepted, it goes to First Reading.
6. First Reading includes the committee report.
7. At the next meeting, the bill is scheduled for a vote.
8. Live voting opens.
9. Senators vote Yes, No, Abstain, or Present.
10. Votes become public after voting closes.
11. Final vote result attaches to the bill record.

Required bill lifecycle state machine:

- Draft Submitted
- Under Chair/Pro Tempore Review
- Rejected for Revision
- Resubmitted
- Accepted for First Reading
- First Reading Completed
- Scheduled for Vote
- Live Vote Open
- Vote Closed
- Passed
- Failed
- Other Final Result
- Public Record Published

Committee rule:
Senators already know their assigned committee. The app should not ask senators to apply for a committee. During onboarding, senators confirm their assigned committee.

Live voting rule:
The public pop-out voting window should show current motion, quorum, vote status, timer, and votes submitted while open. It must not reveal Yes/No/Abstain/Present totals or how any senator voted until the vote closes.

MVP assumptions:

- Either Luis or Jackson may accept/reject a bill for MVP.
- Every accept/reject action must be logged.
- Rejected drafts are private.
- Rejection requires notes.
- Present counts toward quorum.
- Abstain is recorded but does not determine passage.
- A bill passes if Yes votes are greater than No votes, unless later ASG rules override this.
- Senators cannot vote if inactive.
- Public vote totals are hidden until voting closes.
- Committee assignments are confirmed, not applied for.
- Closed vote records should be treated as immutable unless an admin correction flow is used.
- Admin corrections must create audit log entries.

Required file details:

1. `/docs/00_project_context.md`
Include what the portal is, why it exists, who uses it, why it is a Senate operating layer rather than just a voting app, high-level product principles, and what the MVP should prove.

2. `/docs/01_product_requirements.md`
Include MVP scope, out-of-scope items, user roles, permission matrix, core feature list, public vs private data rules, and non-negotiable constraints. Roles must include Senator, Committee Chair, Chair of Senate, Pro Tempore, Admin, and Public Viewer.

3. `/docs/02_asg_legislative_workflow.md`
This is the sacred workflow file. Define the full bill lifecycle state machine. For every state, include description, who can move the bill into this state, required inputs, allowed next states, public visibility, private visibility, edge cases, and QA checks.

4. `/docs/03_voting_rules.md`
Include vote choices, quorum assumptions, open vote behavior, closed vote behavior, public pop-out display rules, senator voting rules, vote privacy rules, vote result calculation, roll-call publication, edge cases, and open ASG rule confirmations needed.

5. `/docs/04_data_model.md`
Define User, SenatorProfile, Committee, CommitteeMembership, Bill, BillRevision, BillStatusEvent, CommitteeReport, Meeting, AgendaItem, VoteSession, VoteRecord, PublicBillRecord, and AuditLog. For each entity, include purpose, suggested fields, relationships, constraints, and notes for future implementation.

6. `/docs/05_ui_screen_spec.md`
Define senator onboarding, senator dashboard, bill submission form, bill detail page, Luis/Jackson review queue, committee directory, committee report page, meeting agenda page, live voting control panel, senator voting screen, public pop-out voting window, public bill archive, and admin dashboard. For each screen, include purpose, primary users, visible data, allowed actions, permission rules, empty states, and error states.

7. `/docs/06_milestones.md`
Define Milestone 0 through Milestone 7. For each milestone, include goal, scope, out-of-scope, acceptance criteria, QA tests, files likely touched, and definition of done.

8. `/docs/07_qa_test_plan.md`
Create a QA plan organized by auth and roles, senator onboarding, committee directory, bill submission, review/rejection/resubmission, First Reading, committee reports, meeting agenda, vote scheduling, live voting, public pop-out, public archive, admin controls, and audit log. Include positive tests, negative tests, permission tests, edge cases, and regression tests.

9. `/docs/08_decision_log.md`
Create or update a decision log. Include unresolved decisions for Luis/Jackson approval, quorum formula, Present and quorum, Abstain and passage, vote changes before close, timer expiration, committee report editing, rejected draft publication, absent senators in roll call, vote thresholds, submitted-status names vs counts, and archive publication timing. For each, include current MVP assumption, risk if wrong, recommended ASG confirmation source, and impacted files/features.

10. `/AGENTS.md`
Update future coding-agent instructions: do not invent governance rules silently, update the decision log when assumptions are made, preserve vote privacy while live vote is open, enforce permissions server-side, keep the workflow state machine consistent, add QA tests for every workflow change, do not expose rejected private drafts publicly, do not reveal vote totals before vote close, do not skip audit logs for sensitive actions, and do not build later milestone features during earlier milestones unless explicitly requested.

11. `/README.md`
Update the README with product summary, repo structure, milestone roadmap, how to use the docs, how future Codex prompts should be run, current build status, and a clear warning that Milestone 0 is documentation/planning only.

12. `/prompts/00_milestone_0_source_of_truth.md`
Create a copy of this Milestone 0 prompt inside the repo so the build process is reproducible.

13. `/prompts/01_milestone_1_auth_roles_senators_committees.md`
Create a draft prompt for the next milestone only. Do not implement it yet. The prompt should ask Codex to build auth scaffolding if not already present, role system, senator profiles, active/inactive status, committee assignments, committee confirmation during onboarding, committee directory, permission checks, and basic tests. It must explicitly say not to build bill submission, voting, or public vote records, and not to ask senators to apply for committees.

Final output required:

1. Files inspected
2. Files created
3. Files updated
4. Key decisions added
5. Any conflicts found
6. Any assumptions made
7. Recommended next command or next milestone prompt
