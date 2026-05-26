# UI Screen Specification

Use the Stitch design as the primary visual reference: Public Sans typography, deep maroon primary color, white cards, charcoal text, light gray background, subtle borders, rounded cards, minimal shadows, and an institutional dashboard feel.

Do not let visual references override `docs/02_asg_legislative_workflow.md` or `docs/03_voting_rules.md`.

## Senator Onboarding
Purpose: Confirm the senator profile and assigned committee.

Primary users: Senator.

Visible data: Name, UARK email, constituency, role, term, voting eligibility, assigned committee.

Allowed actions: Confirm profile; confirm assigned committee.

Permission rules: Senator can confirm own profile. Admin can correct later.

Empty states: No committee assignment found; show admin-contact message, not an application form.

Error states: Missing required profile field; inactive senator; failed save.

Required wording: `Confirm Assigned Committee` and `Confirm the committee you have already been assigned to.`

Forbidden wording: `Apply for a committee`, `Choose your committee`, `Request committee placement`.

## Senator Dashboard
Purpose: Give senators a concise view of their legislative work.

Primary users: Senator, Committee Chair, Chair of Senate, Pro Tempore, Admin.

Visible data: Active bills, review status, upcoming agenda items, committee summary, scheduled votes, recent activity.

Allowed actions: Navigate to legislation, submit bill, view committee, view meeting, enter voting screen when open.

Permission rules: Admin/reviewer controls should not appear to regular senators.

Empty states: No active legislation; no scheduled votes; committee not confirmed.

Error states: Failed to load dashboard data; missing profile.

## Bill Submission Form
Purpose: Let an active senator submit a bill draft for Luis/Jackson review.

Primary users: Senator.

Visible data: Bill title, type, sponsor, co-sponsors, assigned committee, summary, draft document placeholder, notes for Luis/Jackson.

Allowed actions: Save draft if implemented later; submit to Luis and Jackson.

Permission rules: Inactive senators cannot submit.

Empty states: No committees available; no active senator profile.

Error states: Missing title, missing sponsor, missing assigned committee, missing summary, failed submission.

Required copy: Submitted drafts are reviewed by Luis, Chair of Senate, and Jackson, Pro Tempore before being accepted for First Reading.

## Bill Detail Page
Purpose: Show the authoritative bill record and timeline.

Primary users: Senator, Committee Chair, Chair of Senate, Pro Tempore, Admin, Public Viewer for public-safe version.

Visible data: Bill ID, title, sponsor, co-sponsors, committee, type, status, current revision, First Reading date, committee report, scheduled vote, final result, timeline.

Allowed actions: Role-dependent review, resubmit, attach report, schedule vote, view public record.

Permission rules: Private drafts and rejection notes are not public. Review controls only for Luis/Jackson/Admin.

Empty states: No committee report yet; no vote record yet.

Error states: Bill not found; unauthorized private bill; inconsistent status.

## Luis/Jackson Review Queue
Purpose: Review submitted and resubmitted drafts.

Primary users: Luis, Chair of Senate; Jackson, Pro Tempore; Admin if delegated.

Visible data: Draft title, sponsor, committee, submitted date, current revision, notes to reviewers, prior rejection notes.

Allowed actions: Accept for First Reading; reject for revision with notes.

Permission rules: Only Luis/Jackson or explicitly delegated Admin may accept/reject.

Empty states: No drafts awaiting review.

Error states: Reject without notes; accept missing revision; unauthorized reviewer.

## Committee Directory
Purpose: Show committee structure and related legislative work.

Primary users: All internal users and Public Viewer for public-safe version.

Visible data: Committee name, chair, members, active legislation, committee reports.

Allowed actions: View committee detail; Admin correction of membership in later milestones.

Permission rules: Public sees public-safe directory. Admin correction controls are internal only.

Empty states: No active legislation; no reports; no members listed.

Error states: Committee not found; failed load.

## Committee Report Page
Purpose: Create, view, and attach committee reports to bills.

Primary users: Committee Chair, Chair of Senate, Pro Tempore, Admin. Exact edit permissions unresolved.

Visible data: Bill, committee, report recommendation, report text, amendments summary, status, submitted by, submitted date.

Allowed actions: Draft/report actions depending on final permission decision; attach to First Reading.

Permission rules: Public can only see published/attached public-safe reports.

Empty states: No report created for bill.

Error states: Missing recommendation; missing report text; unauthorized edit.

## Meeting Agenda Page
Purpose: Organize First Readings, committee reports, scheduled votes, and new business.

Primary users: Senator, Chair of Senate, Pro Tempore, Admin, Public Viewer for public-safe agenda.

Visible data: Meeting date/time/location, agenda sections, bill references, motion text, vote status.

Allowed actions: Add/schedule items and open votes only for authorized roles in later milestones.

Permission rules: Public sees published agenda only. Admin controls are internal.

Empty states: No agenda items; no scheduled votes.

Error states: Meeting not found; agenda item missing bill version; unauthorized edit.

## Live Voting Control Panel
Purpose: Let authorized operators manage a vote session.

Primary users: Chair of Senate, Pro Tempore, Admin, or other role confirmed later.

Visible data: Current motion, bill version, eligible senators, quorum, timer, submitted count, vote status.

Allowed actions: Open vote, close vote, publish/certify result if authorized.

Permission rules: Operator permissions unresolved and must be confirmed. Totals must still be protected while open.

Empty states: No vote scheduled.

Error states: Open vote without scheduled motion; close already-closed vote; quorum not met warning.

## Senator Voting Screen
Purpose: Let active eligible senators cast a vote during an open vote.

Primary users: Senator.

Visible data: Current motion, bill title, exact bill version, quorum status, timer, submitted count, own vote status.

Allowed actions: Vote Yes, No, Abstain, or Present; change vote while open for MVP.

Permission rules: Inactive senators cannot vote. Public users cannot vote. Vote buttons disabled after close.

Empty states: No live vote open.

Error states: Vote closed; inactive senator; invalid choice; duplicate current vote.

## Public Pop-Out Voting Window
Purpose: Provide a projectable public display during live voting.

Primary users: Public Viewer, meeting attendees.

Visible data while open: Current motion, bill ID/title, quorum, vote status, timer, votes submitted/participation status.

Visible data after close: Final result, Yes total, No total, Abstain total, Present total, quorum, roll-call record, close time.

Allowed actions: None.

Permission rules: Must not show Yes/No/Abstain/Present totals or individual choices while vote is open.

Empty states: No vote currently open.

Error states: Vote data unavailable; status conflict.

## Public Bill Archive
Purpose: Publish searchable public legislation and final vote records.

Primary users: Public Viewer, senators, admins.

Visible data: Public bill metadata, status, sponsor, committee, public summary, final result, closed vote totals, roll-call after publication.

Allowed actions: Search, filter, view record.

Permission rules: Rejected private drafts and rejection notes must not appear.

Empty states: No published records; no search results.

Error states: Record not found; attempted access to private draft.

## Admin Dashboard
Purpose: Manage sensitive corrections and operational oversight.

Primary users: Admin.

Visible data: Pending profile issues, committee corrections, audit log, workflow exceptions, publication status.

Allowed actions: Correct committee assignment, correct senator active status, correct bill metadata, correct closed vote record through audit flow.

Permission rules: Admin-only. Sensitive actions require reason and audit log entry.

Empty states: No pending issues; no audit entries.

Error states: Missing correction reason; unauthorized admin action; failed audit log write.
