# Voting Rules

This file defines voting behavior for the MVP until official ASG rules are fully confirmed.

## Vote Choices

| Choice | Meaning | MVP Effect |
| --- | --- | --- |
| Yes | Senator supports the motion. | Counts in favor. |
| No | Senator opposes the motion. | Counts against. |
| Abstain | Senator records abstention. | Recorded but does not determine passage for MVP. |
| Present | Senator is present for attendance/quorum purposes. | Counts toward quorum for MVP. |

## Quorum Assumptions
- Quorum must be shown before and during votes.
- Quorum for Senate meetings is one-half of senators on roll.
- MVP assumes Present counts toward quorum.
- Senators marked inactive cannot vote and should not count as active eligible voters.
- Live voting implementation remains a later milestone; Milestone 4 only creates pending vote-session shells for scheduled Second Reading/vote items.

## Open Vote Behavior
When a vote is open:

- Active eligible senators may vote Yes, No, Abstain, or Present.
- Senators may change their vote before close for MVP.
- Each senator has one current vote record per vote session.
- Vote status, quorum, timer, and submitted count should update.
- Internal senator view shows vote buttons and live vote status.
- Public pop-out view shows participation status without showing vote choices.

## Closed Vote Behavior
When a vote closes:

- Vote records lock.
- Public final totals may be revealed.
- Public roll-call record may be published.
- Final result attaches to the bill record.
- Any later correction requires an explicit admin correction flow and audit log entry.

## Public Pop-Out Display Rules

### While Vote Is Open
Show:

- Current motion
- Bill ID and title when tied to legislation
- Quorum
- Vote status
- Timer
- Votes submitted count
- Participation status, if ASG confirms whether names may be shown

Do not show:

- Yes total
- No total
- Abstain total
- Present total
- How any senator voted
- Final result projection

### After Vote Closes
Show:

- Final result
- Yes total
- No total
- Abstain total
- Present total
- Quorum status
- Public roll-call vote record
- Time closed
- Certification/publication metadata if available

## Senator Voting Rules
- Senator must be active.
- Senator must be eligible for the motion.
- Vote session must be open.
- Vote choice must be one of Yes, No, Abstain, or Present.
- Inactive senators cannot vote.
- Late votes after close are rejected unless handled by admin correction.
- Vote changes are allowed while open for MVP, but this must be confirmed before production.

## Vote Privacy Rules
- Open vote totals are private.
- Individual vote choices are private while the vote is open.
- Public viewers may see submitted count while open.
- It is acceptable for MVP to show who has submitted a vote only if vote choice remains hidden; whether names or counts should be shown is unresolved.
- Closed vote totals and roll-call records become public after vote close/publication.

## Vote Result Calculation
MVP default:

- Confirm quorum is met.
- Count Yes and No votes.
- Abstain is recorded but does not determine passage.
- Present counts toward quorum but does not determine passage.
- Bill passes if Yes votes are greater than No votes.
- Otherwise the bill fails, unless another final result is entered.

This rule must be confirmed against ASG procedure before production.

## Roll-Call Publication
After vote close and publication:

- Public record should include senator name, constituency, committee, vote choice, and timestamp if approved.
- Absent senators are an unresolved decision.
- Closed records should be treated as immutable unless corrected by admin correction flow.
- Corrections must preserve original value, corrected value, actor, reason, and timestamp.

## Edge Cases
- Quorum not met.
- Tie vote.
- Senator changes vote before close.
- Timer expires before all senators vote.
- Vote closes accidentally.
- Inactive senator attempts to vote.
- Public view refreshes during an open vote.
- Admin correction after publication.
- Motion type requires a different threshold.

## Open ASG Rule Confirmations Needed
- Whether Present counts toward quorum in all cases.
- Whether Abstain affects passage threshold.
- Whether senators can change votes before close.
- Whether timer expiration auto-closes vote.
- Who can open votes.
- Who can close votes.
- Who certifies final results.
- What thresholds apply to different motion types.
- Whether submitted-status should show senator names or only counts.
- Whether public archive publishes immediately after close or after admin confirmation.
