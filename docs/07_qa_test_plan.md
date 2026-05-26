# QA Test Plan

Run QA by milestone and preserve regression tests for prior milestones.

## Auth And Roles
Positive tests: User can load with Senator, Committee Chair, Chair of Senate, Pro Tempore, Admin, and Public Viewer roles.

Negative tests: Unknown role receives limited/default access.

Permission tests: Admin-only controls hidden from senators and public viewers; reviewer controls visible only to Luis/Jackson or delegated Admin.

Edge cases: User has multiple roles; user is inactive; missing profile.

Regression tests: Public routes never expose private drafts or open vote totals.

## Senator Onboarding
Positive tests: Senator confirms profile and assigned committee.

Negative tests: Missing required profile fields fail validation.

Permission tests: Senator can edit own confirmation only; Admin can correct later with audit log.

Edge cases: No committee assignment exists; senator selects wrong known assignment; inactive senator logs in.

Regression tests: Page says `Confirm Assigned Committee` and `Confirm the committee you have already been assigned to.`

## Committee Directory
Positive tests: Directory shows committee name, chair, members, active legislation, and committee reports.

Negative tests: Missing chair displays clear empty state.

Permission tests: Public sees public-safe data only; Admin correction controls are hidden from public and senators.

Edge cases: Empty committee, inactive committee, senator with corrected assignment.

Regression tests: No language implies applying for or choosing a committee.

## Bill Submission
Positive tests: Active senator submits a bill draft with required fields.

Negative tests: Missing title, sponsor, committee, or summary blocks submission.

Permission tests: Inactive senators cannot submit; public viewers cannot submit.

Edge cases: Duplicate title, missing draft document placeholder, wrong committee selected.

Regression tests: Submitted bill enters Draft Submitted then Under Chair/Pro Tempore Review and references Luis/Jackson.

## Review, Rejection, And Resubmission
Positive tests: Luis/Jackson accept a draft for First Reading; Luis/Jackson reject a draft with notes; sponsor resubmits.

Negative tests: Rejection without notes fails; unauthorized reviewer cannot accept/reject.

Permission tests: Only sponsor/co-sponsors, Luis, Jackson, and Admin see rejected draft notes.

Edge cases: Both reviewers act on the same draft; reviewer accepts wrong revision; sponsor abandons rejected draft.

Regression tests: Accept/reject creates status event and audit log; rejected drafts remain private.

## First Reading
Positive tests: Accepted bill can be placed into First Reading and completed with committee report.

Negative tests: First Reading completion without committee report is blocked.

Permission tests: Only authorized roles can complete First Reading.

Edge cases: First Reading postponed; report revised; bill version changed.

Regression tests: Bill moves to First Reading Completed only after report requirement is satisfied.

## Committee Reports
Positive tests: Report displays recommendation, text, amendments summary, submitter, and status.

Negative tests: Missing recommendation or report text fails validation when submitting.

Permission tests: Edit permissions follow final ASG decision; public sees only published/attached public-safe report.

Edge cases: Committee report attached to wrong bill; report edited after First Reading.

Regression tests: First Reading includes the committee report.

## Meeting Agenda
Positive tests: Agenda shows First Readings, Committee Reports, Scheduled Votes, and New Business.

Negative tests: Scheduled vote without motion text fails.

Permission tests: Public sees published agenda; admin controls hidden from public.

Edge cases: Meeting cancelled; agenda item reordered; bill removed from agenda.

Regression tests: Bill scheduled for vote only after First Reading Completed.

## Vote Scheduling
Positive tests: Bill moves from First Reading Completed to Scheduled for Vote with meeting, motion, and bill revision.

Negative tests: Cannot schedule bill in wrong status.

Permission tests: Only authorized roles can schedule vote.

Edge cases: Wrong bill revision selected; duplicate vote session for one agenda item.

Regression tests: Scheduled for Vote state has exact motion text.

## Live Voting
Positive tests: Vote opens; active eligible senator votes Yes, No, Abstain, or Present; senator changes vote while open; vote closes.

Negative tests: Vote rejected when closed; invalid choice rejected; inactive senator blocked.

Permission tests: Public cannot vote; unauthorized user cannot open/close vote.

Edge cases: Timer expires, quorum not met, tie vote, network refresh during open vote.

Regression tests: One current vote per senator; closed vote records lock.

## Public Pop-Out
Positive tests: Open pop-out shows current motion, quorum, vote status, timer, and submitted count; closed pop-out shows final totals and result.

Negative tests: Public open pop-out must not render Yes/No/Abstain/Present totals.

Permission tests: Public viewer cannot access admin controls or individual choices while open.

Edge cases: No active vote; vote closes while pop-out is open; participation names setting changes.

Regression tests: Public vote totals are hidden until vote closes.

## Public Archive
Positive tests: Published bills and closed vote records are searchable and readable.

Negative tests: Private rejected drafts do not appear.

Permission tests: Public only sees public-safe fields.

Edge cases: Publication delayed after close; corrected public record; withdrawn bill.

Regression tests: Final result attaches to bill record; roll-call displays only after close/publication.

## Admin Controls
Positive tests: Admin corrects committee assignment, senator status, bill metadata, or closed vote through correction flow.

Negative tests: Correction without reason fails.

Permission tests: Non-admin cannot access correction controls.

Edge cases: Correction after public publication; correction affects final result.

Regression tests: Every correction creates an audit log entry.

## Audit Log
Positive tests: Accept, reject, committee correction, vote correction, status override, and publication correction create audit entries.

Negative tests: Sensitive action fails if audit entry cannot be created.

Permission tests: Audit log visible only to authorized internal roles.

Edge cases: Old/new values are complex objects; audit metadata is missing.

Regression tests: Audit log is append-only and tied to actor, action, entity, reason, and timestamp.
