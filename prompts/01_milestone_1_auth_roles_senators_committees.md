# Milestone 1 Prompt: Auth, Roles, Senators, Committees

You are working inside the ASG Senate Legislative Portal repo.

Read `AGENTS.md` and every file in `/docs` before coding. Follow `docs/02_asg_legislative_workflow.md` as the workflow source of truth and `docs/03_voting_rules.md` for voting/privacy behavior.

This is Milestone 1 only.

Build the identity, role, senator profile, and committee foundation.

## Build
- Auth scaffolding if not already present.
- Role system for Senator, Committee Chair, Chair of Senate, Pro Tempore, Admin, and Public Viewer.
- Mock/current user support if real auth is not present.
- Senator profiles.
- Active/inactive senator status.
- Voting eligibility field.
- Committee data.
- Committee assignments.
- Committee confirmation during onboarding.
- Committee directory.
- Permission helpers/checks.
- Basic tests or validation scripts for the role and committee rules.

## Required Committee Behavior
Senators already know their assigned committee.

The onboarding UI must say:

- `Confirm Assigned Committee`
- `Confirm the committee you have already been assigned to.`

The app must not say:

- `Apply for a committee`
- `Choose your committee`
- `Request committee placement`

For MVP, senators may select their known assigned committee during onboarding. Admins must be able to correct it later in a future milestone.

## Committee Directory Must Show
- Committee name
- Chair
- Members
- Active legislation placeholder/count if bill data is not built yet
- Committee reports placeholder/count if reports are not built yet

## Permission Expectations
- Public Viewer can see public-safe committee directory data only.
- Senator can confirm their own profile and assigned committee.
- Admin controls should be visible only to Admin users.
- Inactive senators should be represented and should not receive voting eligibility.
- Permission checks should be centralized so later milestones can reuse them.

## Explicitly Do Not Build
- Do not build bill submission yet.
- Do not build bill review yet.
- Do not build committee report editing yet.
- Do not build meeting agendas yet.
- Do not build voting yet.
- Do not build public vote records yet.
- Do not ask senators to apply for committees.
- Senators confirm assigned committees only.

## Acceptance Criteria
- App compiles if implementation code exists.
- Type checks pass if configured.
- Senator onboarding uses the required committee confirmation wording.
- No UI copy implies committee application or committee choice.
- Roles are represented in code/data.
- Senator active/inactive status is represented.
- Committee directory renders committees, chairs, and members.
- Permission helpers cover at least public viewer, senator, reviewer, and admin access.
- Basic tests or validation checks cover committee wording and permission boundaries.

## Final Response
After coding, summarize:

1. Files inspected
2. Files created
3. Files updated
4. How to run the app/tests
5. What Milestone 1 implements
6. What remains intentionally out of scope
