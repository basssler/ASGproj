# ASG Legislative Workflow

This is the sacred workflow file. When requirements conflict, this file wins.

## Core Workflow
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

## Required Bill Lifecycle State Machine
Use these exact statuses unless a future decision explicitly updates this file and the decision log:

1. Draft Submitted
2. Under Chair/Pro Tempore Review
3. Rejected for Revision
4. Resubmitted
5. Accepted for First Reading
6. First Reading Completed
7. Scheduled for Vote
8. Live Vote Open
9. Vote Closed
10. Passed
11. Failed
12. Other Final Result
13. Public Record Published

## State Definitions

### Draft Submitted
Description: A senator has submitted a bill draft into the portal.

Who can move bill into this state: Active senator, or authorized admin submitting on behalf of a senator.

Required inputs: Title, bill type, sponsor, assigned committee, plain-English summary, draft document or placeholder, notes for Luis/Jackson if applicable.

Allowed next states: Under Chair/Pro Tempore Review.

Public visibility: Not public by default.

Private visibility: Sponsor, co-sponsors if included, Luis, Jackson, Admin.

Edge cases: Missing sponsor, inactive senator, missing assigned committee, duplicate title, wrong draft file.

QA checks: Submission creates a bill record, creates first revision, logs submitter and timestamp, and routes to Luis/Jackson.

### Under Chair/Pro Tempore Review
Description: The submitted draft is awaiting review by Luis, Chair of Senate, and Jackson, Pro Tempore.

Who can move bill into this state: System after draft submission or resubmission.

Required inputs: Bill revision, review queue entry, reviewer visibility for Luis/Jackson.

Allowed next states: Rejected for Revision, Accepted for First Reading.

Public visibility: Not public by default.

Private visibility: Sponsor, co-sponsors if included, Luis, Jackson, Admin.

Edge cases: Luis and Jackson disagree, reviewer unavailable, draft needs clarification.

QA checks: Review queue names Luis and Jackson, accept/reject actions are restricted, and every decision is logged.

### Rejected for Revision
Description: Luis or Jackson has returned the draft to the sponsor for revision.

Who can move bill into this state: Luis or Jackson for MVP; Admin only through explicit delegated correction.

Required inputs: Reviewer, rejection notes, timestamp, affected bill revision.

Allowed next states: Resubmitted.

Public visibility: Not public for MVP.

Private visibility: Sponsor, co-sponsors if included, Luis, Jackson, Admin.

Edge cases: Rejection without notes, sponsor disputes notes, draft abandoned.

QA checks: Notes are required, rejection action creates audit/status event, rejected draft does not appear in public archive.

### Resubmitted
Description: The sponsor submits an updated draft after receiving rejection notes.

Who can move bill into this state: Sponsor or authorized admin on behalf of sponsor.

Required inputs: New bill revision, revision summary, response to notes if available.

Allowed next states: Under Chair/Pro Tempore Review.

Public visibility: Not public by default.

Private visibility: Sponsor, co-sponsors if included, Luis, Jackson, Admin.

Edge cases: Resubmission without changes, missing revision summary, wrong version displayed.

QA checks: New revision is linked to prior rejection, old revision remains auditable, review queue shows latest revision.

### Accepted for First Reading
Description: Luis or Jackson accepts the current draft for First Reading.

Who can move bill into this state: Luis or Jackson for MVP; Admin only through explicit delegated correction.

Required inputs: Reviewer, accepted revision, timestamp.

Allowed next states: First Reading Completed.

Public visibility: Public-safe bill metadata may become visible if ASG confirms publication timing; MVP may show accepted bills in internal views first.

Private visibility: Full accepted revision visible internally.

Edge cases: Accepted wrong revision, missing committee report, acceptance later withdrawn.

QA checks: Accepted revision is frozen for First Reading, accept action is logged, bill no longer appears as pending review.

### First Reading Completed
Description: The bill has completed First Reading and includes the committee report.

Who can move bill into this state: Authorized meeting/agenda admin, Chair of Senate, Pro Tempore, or other role confirmed later.

Required inputs: First Reading meeting/date, committee report, current bill revision.

Allowed next states: Scheduled for Vote, Other Final Result.

Public visibility: Public-safe bill status and committee report may be visible once published.

Private visibility: Internal meeting notes and any draft-only material remain private.

Edge cases: Committee report missing, First Reading postponed, report amended after reading.

QA checks: Bill cannot complete First Reading without committee report reference, timeline shows First Reading, next action is vote scheduling.

### Scheduled for Vote
Description: The bill is placed on the next meeting agenda for a vote.

Who can move bill into this state: Authorized agenda manager, Chair of Senate, Pro Tempore, or Admin depending on final ASG rules.

Required inputs: Meeting, agenda item, motion text, bill revision being voted on.

Allowed next states: Live Vote Open, Other Final Result.

Public visibility: Public meeting agenda may show scheduled vote.

Private visibility: Internal scheduling controls and notes.

Edge cases: Meeting cancelled, motion text changed, wrong bill version scheduled, quorum concern.

QA checks: Scheduled vote references exact bill revision and motion text; open-vote controls are permission-gated.

### Live Vote Open
Description: Voting is open during the meeting for the scheduled motion.

Who can move bill into this state: Authorized vote operator confirmed later.

Required inputs: Vote session, motion, quorum display, timer if used, eligible senator list.

Allowed next states: Vote Closed.

Public visibility: Public pop-out shows current motion, quorum, vote status, timer, and votes submitted/participation status only.

Private visibility: Internal senator voting screen shows vote buttons and live vote status.

Edge cases: Inactive senator attempts vote, senator changes vote, timer expires, quorum changes, network failure.

QA checks: Public view does not show Yes/No/Abstain/Present totals or individual choices while open.

### Vote Closed
Description: Voting is closed and vote records are locked.

Who can move bill into this state: Authorized vote operator confirmed later.

Required inputs: Closed timestamp, closing actor, final vote records.

Allowed next states: Passed, Failed, Other Final Result.

Public visibility: Final totals and public roll-call may become visible after close or after admin confirmation, pending final decision.

Private visibility: Internal audit details and correction controls.

Edge cases: Vote closed accidentally, late vote attempt, correction needed, quorum not met.

QA checks: Vote buttons are disabled, vote records cannot change without correction flow, totals calculate only after close.

### Passed
Description: The closed vote result passes under the MVP rule.

Who can move bill into this state: System calculation after vote close, or authorized certifier if manual confirmation is required.

Required inputs: Closed vote totals, quorum status, result calculation.

Allowed next states: Public Record Published.

Public visibility: Public final result once published.

Private visibility: Internal certification and correction controls.

Edge cases: ASG threshold differs by motion type, quorum not met, abstentions affect rule.

QA checks: MVP calculation uses Yes greater than No only after quorum is met; result is attached to bill.

### Failed
Description: The closed vote result fails under the MVP rule.

Who can move bill into this state: System calculation after vote close, or authorized certifier if manual confirmation is required.

Required inputs: Closed vote totals, quorum status, result calculation.

Allowed next states: Public Record Published.

Public visibility: Public final result once published.

Private visibility: Internal certification and correction controls.

Edge cases: Tie vote, quorum not met, special threshold required.

QA checks: Failure result is attached to bill and roll-call is prepared for publication.

### Other Final Result
Description: The bill receives a final outcome other than Passed or Failed, such as tabled, withdrawn, postponed indefinitely, or another ASG-defined result.

Who can move bill into this state: Authorized Senate officer/admin based on final ASG rules.

Required inputs: Result label, reason, actor, timestamp.

Allowed next states: Public Record Published.

Public visibility: Public-safe final result once published.

Private visibility: Internal notes and correction controls.

Edge cases: Outcome lacks clear public wording, outcome later reversed, unclear authority.

QA checks: Other final result requires reason and status event.

### Public Record Published
Description: The final public bill record is available in the public archive.

Who can move bill into this state: System after close/certification or Admin after confirmation, pending final ASG decision.

Required inputs: Final status, vote totals if applicable, roll-call record if applicable, public bill metadata.

Allowed next states: None except explicit admin correction flow.

Public visibility: Public archive, bill record, final vote totals, and roll-call record.

Private visibility: Internal audit log and correction metadata.

Edge cases: Publication should wait for certification, correction after publication, redaction needed.

QA checks: Public archive shows final result, closed totals, roll-call, and does not expose private rejected draft data.
