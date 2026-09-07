# Voting Rules

This file defines portal voting behavior reconciled with the 2026 ASG Constitution, Code, and Senate Standing Rules.

## Vote Choices

| Choice | Meaning | MVP Effect |
| --- | --- | --- |
| Yes | Senator supports the motion. | Counts in favor. |
| No | Senator opposes the motion. | Counts against. |
| Abstain | Senator records abstention. | Recorded but does not determine passage for MVP. |
| Present | Senator is present for attendance/quorum purposes. | Counts toward quorum for MVP. |

## Quorum Assumptions
- Quorum must be shown before and during votes. Officer-recorded attendance gates opening; ordinary submitted ballots must also meet quorum for a valid result. The official ordinary roll excludes technical Admin and the Chair’s exceptional ballot.
- Quorum for Senate meetings is a simple majority of senators on roll, excluding fractional remainders.
- The implementation rule is `quorumRequired = Math.floor(senatorsOnRoll / 2) + 1`.
- If all 51 Senate seats are on roll, quorum is 26. If only 49 senators are on roll, quorum is 25.
- MVP assumes Present counts toward quorum.
- Senators marked inactive cannot vote and should not count as active eligible voters.
- The production roll comes from official Senate membership, not the intentionally partial frontend sample roster.

## Open Vote Behavior
When a vote is open:

- Active eligible senators may vote Yes, No, Abstain, or Present.
- The Chair of Senate may vote only to break or cause a tie, except in a secret ballot. The Chair ballot remains locked unless that exception is recorded.
- Senators may change their vote while ordinary ballots are Open. Beginning manual closure locks ordinary ballots before the restricted Chair tie ballot.
- Each senator has one current vote record per vote session.
- Vote status, quorum, timer, and submitted count should update.
- Internal senator view shows vote buttons and live vote status.
- Public pop-out view shows quorum, timer, vote status, and submitted count without names or vote choices.

## Closed Vote Behavior
When a vote closes:

- Vote records lock.
- Public final totals may be revealed.
- Only the Chair may certify and publish the locked totals and public roll call.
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
- Vote changes are allowed while open in the frontend model; the final selection locks at close.

## Vote Privacy Rules
- Open vote totals are private.
- Individual vote choices are private while the vote is open.
- Public viewers may see submitted count while open.
- The public open-vote display shows only an aggregate submitted count, never individual participation names.
- Closed vote totals and roll-call records become public after vote close/publication.

## Vote Result Calculation
MVP default:

- Confirm quorum is met as a gate before result calculation.
- Count Yes and No votes.
- Abstain is recorded but does not determine passage.
- Present counts toward quorum but does not determine passage.
- Bill passes if Yes votes are greater than No votes: `passes = quorumMet && yesCount > noCount`.
- With quorum, a tie or No majority fails. Without quorum, record Other Final Result: Quorum Not Met.

This rule follows the current interpretation that ordinary bills and resolutions require a majority vote once quorum is met. Do not model passage as a majority of quorum unless ASG gives a contrary interpretation.

## Roll-Call Publication
After vote close and publication:

- Public record should include senator name, constituency, committee, vote choice, and timestamp if approved.
- Nonparticipants are labeled No ballot submitted; absence is not inferred.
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

## First-meeting decisions
- Chair and Pro Tempore open and close; only Chair certifies/publishes.
- Timer expiry is advisory and does not auto-close.
- Open → Closing freezes ordinary ballots; one audited Chair Yes/No ballot is permitted only to cause/break a tie, then an officer records the decision/waiver and closes.
- Elections, secret ballots, and special-threshold motions stay outside this release.
- After publication, Admin may correct an existing ballot with original/new values and a reason, followed by Chair recertification. Prior public revisions are retained.

## Historical questions (resolved for the first-meeting release above)
- Whether Present counts toward quorum in all cases.
- Whether any special motion type uses a threshold other than Yes greater than No after quorum is met.
- Whether senators can change votes before close.
- Whether timer expiration auto-closes vote.
- Who can open votes.
- Who can close votes.
- Who certifies final results.
- What thresholds apply to different motion types.
- Whether internal operators need an audited Chair tie-vote authorization action.
- Whether public archive publishes immediately after close or after admin confirmation.
