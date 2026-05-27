# Project Context

## What This Portal Is
The ASG Senate Legislative Portal is a governance operations web application for the University of Arkansas Associated Student Government Senate.

It exists to track legislation, committees, bill review, first readings, committee reports, meeting agendas, live votes, public vote records, senator membership, and audit history in one coherent system.

This is not just a voting app. Voting is one part of a larger Senate operating layer that should preserve the procedural path from draft submission through public record publication.

## Why It Exists
ASG Senate needs a system that makes legislative work easier to run, easier to audit, and easier for the public to understand. The portal should reduce confusion about where a bill is, who reviewed it, when it will be read or voted on, and what final public action was taken.

The product should improve:

- Procedural accuracy
- Meeting efficiency
- Public transparency
- Senator accountability
- Committee visibility
- Institutional memory
- Confidence in published vote records

## Primary Users

### Senator
Confirms profile and assigned committee, submits legislation, reviews assigned committee work, votes during live meetings, and views public records.

### Committee Chair
Oversees committee membership, committee legislation, and committee reports.

### Chair of Senate
Luis reviews filed bill drafts, accepts drafts for First Reading, returns drafts for revision with notes, refers bills to committee after First Reading, and schedules Second Reading/vote preparation.

### Pro Tempore
Jackson receives/files submitted bill drafts and may view filing/review context. Jackson does not accept or reject bills for First Reading in the MVP.

### Admin
Maintains records, corrects senator and committee data, manages sensitive administrative actions, and creates audit log entries for corrections.

### Public Viewer
Views public legislation, committee information, meeting information, closed vote totals, and public roll-call records.

## Senate Operating Layer
The portal must connect the full legislative chain:

1. A senator submits a draft.
2. The Pro Tempore receives/files it.
3. The Chair of Senate accepts it for First Reading or returns it for revision with notes.
4. Accepted drafts are scheduled for First Reading.
5. First Reading is completed without requiring a committee report.
6. The Chair refers the bill to a standing committee after First Reading.
7. The committee chair submits the committee report before Second Reading.
8. The bill can be scheduled for Second Reading/vote only after the report is submitted.
9. Live voting, public totals, and public roll-call records are later milestones.

Each step should leave a clear record of status, actor, timestamp, and required notes where applicable.

## Product Principles
- Keep the interface simple, professional, and official.
- Prioritize ASG procedure over flashy features.
- Preserve auditability for legislation, votes, committee changes, and admin decisions.
- Make public records clear, searchable, and defensible.
- Build incrementally by milestone.
- Use mock data first and defer backend integration until the workflow is validated.
- If a governance rule is unclear, document the assumption in `docs/08_decision_log.md`.

## What The MVP Should Prove
The MVP should prove that ASG Senate can use one system to:

- Confirm senators and their assigned committees without implying committee applications.
- Submit bill drafts for Pro Tempore filing and Chair review.
- Accept or reject drafts with logged Chair decisions.
- Move accepted drafts into First Reading without requiring committee reports.
- Refer bills to committee after First Reading.
- Submit committee reports before Second Reading.
- Schedule Second Reading/vote with a pending vote-session shell only.
- Maintain a defensible audit trail for sensitive actions.
