> Superseded by the current roadmap in `docs/06_milestones.md`. This older prompt reflects the prior local-state Milestone 2 and should not be used unless it is intentionally revised against the current workflow and milestone sequence.

Read AGENTS.md and all files in /docs before coding.

Milestone 2 goal:
Add local state behavior to the existing frontend prototype. Do not add a real backend yet.

Build these interactions:

1. Senator confirms profile and assigned committee.
2. Submit New Bill creates a new bill in local state with status Submitted for Review.
3. Admin Review Queue can accept a bill for First Reading.
4. Admin Review Queue can return a bill for revision with required notes.
5. Bill Detail Page reflects status changes.
6. Meeting Agenda can show a bill under First Readings or Scheduled Votes based on status.
7. Admin can open a mock vote for a scheduled motion.
8. Senator can vote Yes, No, Abstain, or Present while vote is open.
9. Senator can change vote while vote is open.
10. Admin can close the vote.
11. Public pop-out hides totals while open and reveals totals after close.
12. Vote Results page shows final public roll-call record after close.

Rules:

- Keep local state clean and easy to replace later with Supabase.
- Do not expose public vote totals before vote close.
- One senator should only have one current vote per motion.
- Keep audit/event notes in local mock state where reasonable.

Before coding:
Explain the local state approach.

After coding:
Explain what changed, how to test each workflow, and what remains for Milestone 3.
