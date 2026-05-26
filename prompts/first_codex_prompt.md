> Superseded by `prompts/01_milestone_1_auth_roles_senators_committees.md` for the current roadmap. This older prompt reflects the prior frontend-prototype-first sequence and should not be used unless it is intentionally revised against `docs/02_asg_legislative_workflow.md` and `docs/06_milestones.md`.

Read AGENTS.md and all files in /docs before coding.

Also inspect:

- /assets/reference/
- /stitch_output/

Milestone 1 goal:
Create the frontend-only MVP shell for the ASG Senate Legislative Portal using mock data and the uploaded Stitch prototype as the visual reference.

Important:
Do not wire a real database yet.
Do not add Supabase yet.
Do not build auth yet.
Use mock data and realistic interactions/states.

Build a clean Next.js + TypeScript + Tailwind application with the following screens:

1. Login / Welcome
2. Senator Onboarding: Confirm Profile
3. Main Dashboard
4. Legislation Tracker
5. Submit New Bill
6. Admin Review Queue for Luis/Jackson
7. Bill Detail Page
8. Committee Directory
9. Meeting Agenda
10. Internal Live Voting Screen
11. Public Pop-Out Live Vote Window
12. Vote Results / Public Vote Record
13. Members / Senator Directory
14. Public Portal

Use the Stitch screens for the first six screens:

- /assets/reference/stitch-01-login-welcome.png
- /assets/reference/stitch-02-senator-onboarding-confirm-profile.png
- /assets/reference/stitch-03-main-dashboard.png
- /assets/reference/stitch-04-legislation-tracker.png
- /assets/reference/stitch-05-submit-new-bill.png
- /assets/reference/stitch-06-admin-review-queue.png

Create the missing screens in the same style.

Required behavior and content:

- Use reusable components for cards, tables, status pills, sidebar, page headers, buttons, and timeline.
- Centralize mock data in /lib/mock or a similar location.
- Centralize status definitions and vote state logic.
- Committee onboarding must say “Confirm Assigned Committee,” not “Choose Committee.”
- Include the note: “Confirm the committee you have already been assigned to.”
- The bill review workflow must show drafts going to Luis, Chair of Senate, and Jackson, Pro Tempore.
- Public pop-out live vote view must not show Yes/No/Abstain/Present totals while vote is open.
- Public pop-out should show only votes submitted, quorum, timer, bill, motion, and status while open.
- Closed vote state should reveal final totals and result.
- Vote choices are Yes, No, Abstain, and Present.
- Make the app feel realistic and clickable, even if data is mocked.

Recommended file structure:

- app/
- components/layout/
- components/ui/
- components/legislation/
- components/voting/
- components/committees/
- lib/mock/
- lib/status.ts
- lib/voting.ts
- types/

Deliverables:

1. Working app shell.
2. Organized component structure.
3. Mock data for senators, committees, legislation, meetings, motions, and votes.
4. Screens matching the workflow.
5. README instructions for running the app.
6. Notes on what should be built in Milestone 2.

Before coding:
Briefly summarize your implementation plan and file structure.

After coding:
List what was implemented, how to run it, and what remains incomplete.
