# QA Test Plan

Run QA by milestone and preserve regression tests for prior milestones.

## Auth And Roles
- User can load with Senator, Committee Chair, Chair of Senate, Pro Tempore, Admin, and Public Viewer roles.
- Admin-only controls are hidden from senators and public viewers.
- Inactive senators cannot submit legislation or vote in later milestones.

## Senator Onboarding
- Page says `Confirm Assigned Committee`.
- Page says `Confirm the committee you have already been assigned to.`
- Implementation does not say `Apply for a committee`, `Choose your committee`, or `Request committee placement`.

## Committee Directory
- Directory shows committee name, chair, members, active legislation, and committee reports.
- Public sees public-safe data only.
- Admin correction controls are hidden from public and senators.

## Bill Submission
- Active senator submits a bill draft with required fields.
- Missing title, sponsor, committee, or summary blocks submission.
- Submitted bill enters Draft Submitted.
- Public viewers and inactive senators cannot submit.

## Filing, Review, Rejection, And Resubmission
- Pro Tempore can file a bill.
- Filing creates Filed by Pro Tempore and Under Chair Review status events.
- Pro Tempore cannot accept/reject a bill for First Reading.
- Chair of Senate can accept/reject a bill for First Reading.
- Rejection without notes fails.
- Rejection with notes succeeds.
- Sponsor can resubmit a rejected bill.
- Resubmission awaits Pro Tempore filing.
- Rejected drafts and rejection notes remain private.
- Old `Under Chair/Pro Tempore Review` status is not used in new mock data or UI.

## First Reading
- Accepted bill can be scheduled for First Reading.
- Bill not Accepted for First Reading cannot be scheduled for First Reading.
- Scheduled First Reading can be completed.
- First Reading completion creates status event and audit placeholder.
- Committee report is not required to complete First Reading.

## Committee Referral And Reports
- Chair can refer bill to committee after First Reading.
- Committee Report Pending status appears after referral.
- Committee report can only be submitted after referral.
- Committee chair can submit report for the relevant committee.
- Recommendation must support Pass, Pass with Amendments, Do Not Pass, and Hold.
- Committee report is required before Second Reading/vote scheduling.

## Meeting Agenda
- Agenda shows meeting title, date/time/location, agenda published status, quorum requirement, and empty states.
- Agenda sections include Call to Order, Roll Call, Approval of Minutes, Special Orders, Public Comment, Old Business, New Business, First Readings, Committee Reports, Second Readings / Scheduled Votes, Announcements, and Adjournment.
- First Reading items, Committee Report items, and Second Reading/Scheduled Vote items render with bill status chips.

## Second Reading / Vote Scheduling
- Bill with submitted committee report can be scheduled for Second Reading/vote.
- Scheduling requires meeting, motion text, exact bill revision, and committee report reference.
- Scheduling creates agenda item.
- Scheduling creates pending vote-session shell only.
- No vote can be opened.
- No senator voting buttons exist.
- No public pop-out voting window is created.
- No vote totals are calculated.

## Live Voting
- Open public pop-out must hide totals and choices.
- Internal senator view may show vote buttons only when vote is open.
- Closed vote records lock unless corrected through an audited admin flow.
- Chair of Senate can open and close a pending vote session.
- Unauthorized users cannot open or close a vote session.
- Active eligible senators can vote Yes, No, Abstain, or Present while open.
- Inactive senators and Public Viewer users cannot vote.
- One current vote per senator per vote session is maintained.
- Vote changes are allowed while open for MVP.
- Closing a vote calculates Yes, No, Abstain, and Present totals.
- No Public Record Published status is created until the public archive milestone.

## Public Archive
- Rejected private drafts do not appear.
- Public archive publishes only final public records in a later milestone.

## Admin Controls
- Corrections require reason and audit log entry in later milestones.
- Non-admin cannot access correction controls.
