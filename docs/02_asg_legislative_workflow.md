# ASG Legislative Workflow

This is the sacred workflow file. When requirements conflict, this file wins.

## Core Workflow
1. Senator submits a bill draft.
2. The Pro Tempore receives/files the bill.
3. The Chair of Senate decides whether the bill is accepted or rejected for First Reading.
4. The Pro Tempore does not accept or reject the bill for First Reading in the MVP.
5. If rejected, the bill returns for revision with notes.
6. If accepted, the bill is scheduled for First Reading.
7. First Reading may be completed after the bill is scheduled and read; it does not require a committee report.
8. After First Reading, the Chair of Senate refers the bill to a standing committee.
9. The committee reviews the legislation.
10. The committee chair submits/delivers the committee report before Second Reading.
11. The bill can only be scheduled for Second Reading/vote after the committee report is submitted.
12. Scheduling Second Reading/vote may create a pending vote-session shell, but live voting is a later milestone.

## Standing Rules Procedure Anchors
- Legislation is submitted to the Chair of Senate by the Friday deadline before the meeting where it will be considered.
- After First Reading, legislation is referred to a standing committee by the Chair of Senate.
- Before Second Reading, the committee chair reports the committee's recommendation.
- Committee recommendations are Pass, Pass with Amendments, Do Not Pass, or Hold.
- Committee chairs are responsible for delivering committee reports to the Senate.
- Quorum for Senate meetings is one-half of senators on roll.
- Legislative voting can happen by unanimous consent or roll call/electronic vote, but live voting implementation remains later.

## Required Bill Lifecycle State Machine
Use these exact statuses unless a future decision explicitly updates this file and the decision log:

1. Draft Submitted
2. Filed by Pro Tempore
3. Under Chair Review
4. Rejected for Revision
5. Resubmitted
6. Accepted for First Reading
7. Scheduled for First Reading
8. First Reading Completed
9. Referred to Committee
10. Committee Report Pending
11. Committee Report Submitted
12. Scheduled for Second Reading / Vote
13. Live Vote Open
14. Vote Closed
15. Passed
16. Failed
17. Other Final Result
18. Public Record Published

## State Definitions

### Draft Submitted
Description: A senator has submitted a bill draft into the portal.

Who can move bill into this state: Active senator, or authorized admin submitting on behalf of a senator in a later milestone.

Required inputs: Title, bill type, sponsor, assigned committee, plain-English summary, draft document or placeholder, notes to the Pro Tempore and Chair if applicable.

Allowed next states: Filed by Pro Tempore.

Public visibility: Not public by default.

QA checks: Submission creates a bill record, creates first revision, logs submitter and timestamp, and does not allow public access to rejected-private material.

### Filed by Pro Tempore
Description: The Pro Tempore receives/files the submitted bill.

Who can move bill into this state: Pro Tempore for MVP.

Required inputs: Bill revision, filing actor, timestamp.

Allowed next states: Under Chair Review.

Public visibility: Not public by default.

QA checks: Filing creates a status event and audit placeholder. Pro Tempore filing does not accept or reject the bill.

### Under Chair Review
Description: The filed bill is awaiting the Chair of Senate's decision for First Reading.

Who can move bill into this state: System after Pro Tempore filing.

Required inputs: Filed bill revision, review queue entry for Chair of Senate.

Allowed next states: Rejected for Revision, Accepted for First Reading.

Public visibility: Not public by default.

QA checks: Review queue shows Chair decision context. Only the Chair of Senate can accept or reject for First Reading.

### Rejected for Revision
Description: The Chair of Senate has returned the bill to the sponsor for revision.

Who can move bill into this state: Chair of Senate for MVP; Admin only through an explicit delegated correction flow in a later milestone.

Required inputs: Chair, rejection notes, timestamp, affected bill revision.

Allowed next states: Resubmitted.

Public visibility: Not public for MVP.

QA checks: Notes are required, rejection action creates audit/status event, rejected draft does not appear in public archive.

### Resubmitted
Description: The sponsor submits an updated draft after receiving rejection notes.

Who can move bill into this state: Sponsor or authorized admin on behalf of sponsor in a later milestone.

Required inputs: New bill revision, revision summary, response to notes if available.

Allowed next states: Filed by Pro Tempore.

Public visibility: Not public by default.

QA checks: New revision is linked to prior rejection, old revision remains auditable, and the bill awaits Pro Tempore filing again.

### Accepted for First Reading
Description: The Chair of Senate accepts the current draft for First Reading.

Who can move bill into this state: Chair of Senate for MVP.

Required inputs: Chair, accepted revision, timestamp.

Allowed next states: Scheduled for First Reading.

Public visibility: Public-safe bill metadata may become visible if ASG confirms publication timing.

QA checks: Accepted revision is frozen for First Reading, accept action is logged, and Pro Tempore cannot perform this action.

### Scheduled for First Reading
Description: The accepted bill is placed on a meeting agenda for First Reading.

Who can move bill into this state: Chair of Senate for MVP.

Required inputs: Meeting, agenda item, accepted revision.

Allowed next states: First Reading Completed.

Public visibility: Public meeting agenda may show scheduled First Reading.

QA checks: Only accepted bills can be scheduled for First Reading.

### First Reading Completed
Description: The bill has completed First Reading.

Who can move bill into this state: Chair of Senate for MVP.

Required inputs: First Reading meeting/date and current bill revision.

Allowed next states: Referred to Committee.

Public visibility: Public-safe bill status may be visible once published.

QA checks: First Reading completion does not require a committee report.

### Referred to Committee
Description: After First Reading, the Chair of Senate refers the bill to a standing committee.

Who can move bill into this state: Chair of Senate.

Required inputs: Committee, referring actor, timestamp.

Allowed next states: Committee Report Pending.

Public visibility: Public-safe status may be visible once agenda/records are published.

QA checks: Referral only happens after First Reading completion.

### Committee Report Pending
Description: The referred committee is reviewing the legislation and the report is not yet submitted.

Who can move bill into this state: System after Chair referral.

Required inputs: Referred committee.

Allowed next states: Committee Report Submitted.

Public visibility: Public-safe status may be visible.

QA checks: Second Reading/vote scheduling is blocked while report is pending.

### Committee Report Submitted
Description: The committee chair has submitted/delivered the committee report before Second Reading.

Who can move bill into this state: Committee chair for the assigned committee.

Required inputs: Recommendation, report text, submitter, timestamp.

Allowed next states: Scheduled for Second Reading / Vote, Other Final Result.

Public visibility: Public-safe report may be visible once published.

QA checks: Recommendation must be Pass, Pass with Amendments, Do Not Pass, or Hold.

### Scheduled for Second Reading / Vote
Description: The bill is placed on a meeting agenda for Second Reading and vote preparation.

Who can move bill into this state: Chair of Senate for MVP.

Required inputs: Meeting, agenda item, motion text, exact bill revision, committee report reference.

Allowed next states: Live Vote Open, Other Final Result.

Public visibility: Public meeting agenda may show scheduled Second Reading/vote.

QA checks: Scheduling creates an agenda item and pending vote-session shell only; it does not open voting or reveal totals.

### Live Vote Open
Description: Voting is open during a meeting for the scheduled motion. This is out of scope until the live voting milestone.

Who can move bill into this state: Authorized vote operator confirmed later.

Required inputs: Vote session, motion, quorum display, timer if used, eligible senator list.

Allowed next states: Vote Closed.

Public visibility: Public pop-out shows current motion, quorum, vote status, timer, and submitted count only.

QA checks: Public view does not show Yes/No/Abstain/Present totals or individual choices while open.

### Vote Closed
Description: Voting is closed and vote records are locked.

Who can move bill into this state: Authorized vote operator confirmed later.

Required inputs: Closed timestamp, closing actor, final vote records.

Allowed next states: Passed, Failed, Other Final Result.

Public visibility: Final totals and public roll-call may become visible after close or certification.

QA checks: Vote buttons are disabled and vote records cannot change without correction flow.

### Passed
Description: The closed vote result passes under the confirmed rule.

Allowed next states: Public Record Published.

### Failed
Description: The closed vote result fails under the confirmed rule.

Allowed next states: Public Record Published.

### Other Final Result
Description: The bill receives a final outcome other than Passed or Failed, such as tabled, withdrawn, postponed indefinitely, or another ASG-defined result.

Allowed next states: Public Record Published.

### Public Record Published
Description: The final public bill record is available in the public archive.

Allowed next states: None except explicit admin correction flow.
