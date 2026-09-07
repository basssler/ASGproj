# Backend Readiness Handoff

## Purpose

Implementation update (2026-09-04): the local Supabase pre-voting implementation now supplies version-controlled migrations, authenticated Express routes, database workflow enforcement, and a separate pilot interface. This document retains the requirements handoff; see [the pilot runbook](12_supabase_pilot_runbook.md) for implemented scope, validation limits, and exact pending setup. Voting and final publication requirements below remain later milestones.

This document records the frontend contract that the SQL and API layers must support before production. It does not prescribe a database engine or implement a migration. When this handoff conflicts with a general product note, the legislative workflow and voting rules remain authoritative.

## Schema changes required before persistence

### Legislation intake and Chair review

- `Bill.billNumber` must be nullable until the Chair of Senate accepts the filed draft for First Reading. Assign numbers transactionally and prevent duplicates within a legislative session.
- `Bill.assignedCommitteeId` must be nullable until First Reading is completed and the Chair refers the legislation.
- Store `submissionMethod`, `submittedAt`, `publicPostedAt`, `reviewDisposition`, and the current accepted public revision separately from the working revision.
- Represent authors with a `BillAuthor` relationship. At least one author must be a current Senator.
- Keep the Senator sponsor separate from authors. Enforce that the sponsor is active, current, and not also an author on the same legislation.
- Chair actions must support accept, return for revision, and defer. Return and defer reasons belong in immutable status/audit events.
- Rejected drafts and their revision notes must never be returned by public queries.

### Revisions and public reading copies

- Preserve every `BillRevision`; do not overwrite submitted documents.
- Record which revision was accepted and publicly posted.
- Store document URLs as validated HTTP(S) locations or managed-file identifiers. Do not coerce filenames into navigable URLs.
- Public legislation queries begin at `Accepted for First Reading` and exclude private drafts and returned revisions.

### Committee referral and reports

- Use the eight standing committees in the current mock data and workflow documentation.
- Allow more than one `CommitteeReport` per bill. A Hold is an interim report and must not satisfy the Second Reading requirement.
- A Hold requires a reason, required action, and report-again-by meeting.
- A final report requires recommendation, consideration summary, rationale, vote counts, unanimity, majority report, optional minority report, and proposed amendments.
- If the recommendation is not unanimous, require a minority report or an explicit recorded reason that none was submitted.
- `Do Not Pass` still satisfies report delivery and proceeds to Senate consideration; it is not an automatic final result.

### Meetings and agendas

- Persist the preliminary-agenda and official-agenda publication timestamps.
- Preserve the adopted agenda order as an ordered enum or stable lookup, including separate Old Business and New Business sections.
- Model First Reading, committee report consideration, and Second Reading/vote as agenda item kinds instead of inventing top-level agenda sections.
- Record post-publication order changes with the authorizing two-thirds vote and an audit entry.

### Voting and public records

- Compute quorum from the number of Senators on the roll for that meeting: `floor(senatorsOnRoll / 2) + 1`.
- Final legislative votes are roll call unless unanimous consent is validly recorded.
- The Chair of Senate may cast a ballot only when authorized to break or cause a tie, except for a secret ballot. Store that authorization explicitly.
- During an open vote, public endpoints may expose status, quorum, timer, and submitted-ballot count only. They must not expose totals or individual choices.
- Closing a vote freezes the result. Later corrections require an explicit privileged correction record and audit event.
- Publishing a final record should be transactional and idempotent. Store the publication time and required approval/signature metadata; publish vote records within the Code deadline.

### Authorization and auditability

- Enforce permissions in the API and database transaction layer, not only in the browser.
- Sensitive actions must create immutable `AuditLog` records with actor, action, entity, reason, timestamp, and before/after references where applicable.
- Public queries must use an allowlist of public-safe fields rather than serializing internal models and removing fields afterward.
- Validate status transitions against the centralized status machine and reject out-of-order writes.

## Recommended implementation order

1. Migrate nullable pre-acceptance and pre-referral fields without changing existing records.
2. Add bill authors, sponsor constraints, revisions, and Chair-disposition events.
3. Add multi-report committee semantics, including Hold.
4. Add ordered agenda items and agenda-publication records.
5. Add server-side transition and permission enforcement with audit transactions.
6. Add vote privacy views and public-record publication.
7. Replace mock adapters one module at a time while keeping the current frontend validation suite green.

## Compatibility note

Some static seed bills still contain legacy non-null bill numbers and committee IDs so the current API validator can seed the existing schema. The frontend intentionally hides those committee values until an active referral status. New in-memory submissions already follow the future contract by starting without a bill number or committee assignment.

## Production acceptance checks

- A new draft persists without a number or committee.
- A Chair acceptance assigns one unique number and public reading copy.
- A rejected or deferred draft cannot appear through any public route or endpoint.
- First Reading can complete without a committee report.
- Second Reading cannot be scheduled after a Hold or without a final report.
- Open-vote public responses contain no totals or individual ballots.
- Closed-vote records show final totals and roll call only after close.
- Every sensitive transition has a matching audit record.
- Existing frontend and API validation commands pass against the migrated backend.
