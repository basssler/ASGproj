# Data Model

This is the MVP-oriented data model for the ASG Senate Legislative Portal. Field names are suggested and may change during implementation, but entity meaning and relationships should remain stable unless the decision log is updated.

## User
Purpose: Represents an authenticated account or mock user session.

Suggested fields: `id`, `email`, `display_name`, `role`, `is_active`, `created_at`, `updated_at`.

Relationships: May have one `SenatorProfile`.

Constraints: Email should be unique. Role must be one of Senator, Committee Chair, Chair of Senate, Pro Tempore, Admin, or Public Viewer.

Notes for future implementation: Real authentication can be added later with Supabase or University SSO. Permissions must be enforced server-side when a backend exists.

## SenatorProfile
Purpose: Stores Senate-specific profile and voting eligibility data.

Suggested fields: `id`, `user_id`, `first_name`, `last_name`, `uark_email`, `constituency`, `senate_role`, `term`, `active_status`, `voting_eligible`, `profile_confirmed_at`, `created_at`, `updated_at`.

Relationships: Belongs to `User`; has many `CommitteeMembership`; sponsors many `Bill`; has many `VoteRecord`.

Constraints: Inactive senators cannot vote. Voting eligibility should be explicit, not inferred from role text.

Notes for future implementation: Keep account identity separate from senator profile because a user may later need admin access or historical records.

## Committee
Purpose: Represents an ASG Senate committee.

Suggested fields: `id`, `name`, `description`, `chair_senator_profile_id`, `is_active`, `meeting_time`, `created_at`, `updated_at`.

Relationships: Has many `CommitteeMembership`; has many `Bill`; has many `CommitteeReport`.

Constraints: Committee names should be unique while active. Chair should also have a membership record.

Notes for future implementation: Committee directory must show committee name, chair, members, active legislation, and committee reports.

## CommitteeMembership
Purpose: Records a senator's confirmed committee assignment.

Suggested fields: `id`, `senator_profile_id`, `committee_id`, `committee_role`, `confirmation_status`, `confirmed_at`, `corrected_by_user_id`, `correction_reason`, `created_at`, `updated_at`.

Relationships: Belongs to `SenatorProfile`, `Committee`, and optionally correcting `User`.

Constraints: Senators confirm assigned committees; they do not apply for committees. Admin corrections must create `AuditLog` entries.

Notes for future implementation: Valid confirmation statuses may include `pending_confirmation`, `self_confirmed`, `admin_verified`, and `admin_corrected`.

## Bill
Purpose: Represents a bill, resolution, amendment, or related legislative item.

Suggested fields: `id`, `bill_number`, `title`, `bill_type`, `sponsor_senator_profile_id`, `assigned_committee_id`, `status`, `current_revision_id`, `first_reading_meeting_id`, `scheduled_vote_meeting_id`, `final_result`, `public_record_published_at`, `created_at`, `updated_at`.

Relationships: Belongs to sponsor `SenatorProfile` and `Committee`; has many `BillRevision`, `BillStatusEvent`, `CommitteeReport`, `AgendaItem`, `VoteSession`; may have one `PublicBillRecord`.

Constraints: Status must match `docs/02_asg_legislative_workflow.md`. Final result must attach to the bill record.

Notes for future implementation: Co-sponsors can be modeled with a join table when needed.

## BillRevision
Purpose: Stores submitted draft versions and accepted bill versions.

Suggested fields: `id`, `bill_id`, `revision_number`, `document_url`, `plain_english_summary`, `change_summary`, `notes_to_reviewers`, `created_by_user_id`, `accepted_for_first_reading_at`, `created_at`.

Relationships: Belongs to `Bill` and creator `User`; referenced by `VoteSession` when a specific version is voted on.

Constraints: Accepted revision should be frozen for First Reading. Rejected revisions remain private for MVP.

Notes for future implementation: File storage can be added later. Mock data may use placeholder document URLs.

## BillStatusEvent
Purpose: Provides an auditable timeline of bill state changes.

Suggested fields: `id`, `bill_id`, `from_status`, `to_status`, `actor_user_id`, `reason`, `notes`, `created_at`.

Relationships: Belongs to `Bill` and actor `User`.

Constraints: Sensitive transitions such as rejection, acceptance, vote close, and publication must be recorded.

Notes for future implementation: This is separate from `AuditLog` because bill timeline events are product-visible internally.

## CommitteeReport
Purpose: Stores the committee report required for First Reading.

Suggested fields: `id`, `bill_id`, `committee_id`, `report_title`, `recommendation`, `report_text`, `amendments_summary`, `status`, `submitted_by_user_id`, `submitted_at`, `attached_to_first_reading_at`, `created_at`, `updated_at`.

Relationships: Belongs to `Bill`, `Committee`, and submitter `User`.

Constraints: First Reading completion requires a committee report reference. Who can edit reports is unresolved.

Notes for future implementation: Report statuses may include `draft`, `submitted`, `attached`, and `revised`.

## Meeting
Purpose: Represents a Senate meeting.

Suggested fields: `id`, `title`, `meeting_date`, `start_time`, `location`, `status`, `agenda_published_at`, `quorum_required`, `senators_present_count`, `created_at`, `updated_at`.

Relationships: Has many `AgendaItem` and `VoteSession`.

Constraints: Vote scheduling must reference a meeting.

Notes for future implementation: Attendance may become its own entity if needed.

## AgendaItem
Purpose: Represents an item on a meeting agenda.

Suggested fields: `id`, `meeting_id`, `bill_id`, `section`, `motion_text`, `order_index`, `status`, `notes`, `created_at`, `updated_at`.

Relationships: Belongs to `Meeting`; optionally belongs to `Bill`; may have one `VoteSession`.

Constraints: Sections should support First Readings, Committee Reports, Scheduled Votes, and New Business.

Notes for future implementation: Scheduled vote agenda items should include exact motion text.

## VoteSession
Purpose: Represents a live or closed vote on a specific motion.

Suggested fields: `id`, `meeting_id`, `agenda_item_id`, `bill_id`, `bill_revision_id`, `motion_text`, `motion_type`, `status`, `opened_by_user_id`, `closed_by_user_id`, `opened_at`, `closed_at`, `timer_seconds`, `quorum_required`, `quorum_met`, `yes_count`, `no_count`, `abstain_count`, `present_count`, `final_result`, `published_at`, `created_at`, `updated_at`.

Relationships: Belongs to `Meeting`, optionally `AgendaItem`, `Bill`, and `BillRevision`; has many `VoteRecord`.

Constraints: Public totals must not be exposed while status is open. Closed records are immutable except through admin correction.

Notes for future implementation: The UI may calculate counts client-side for mock data, but backend implementation must enforce privacy and locking.

## VoteRecord
Purpose: Records one senator's current vote choice for one vote session.

Suggested fields: `id`, `vote_session_id`, `senator_profile_id`, `choice`, `is_current`, `submitted_at`, `updated_at`, `corrected_by_user_id`, `correction_reason`.

Relationships: Belongs to `VoteSession` and `SenatorProfile`.

Constraints: One current vote per senator per vote session. Choice must be Yes, No, Abstain, or Present. Inactive senators cannot vote.

Notes for future implementation: If vote changes remain allowed, preserve previous choices in audit/history rather than overwriting without trace.

## PublicBillRecord
Purpose: Stores the public-facing final record for a bill.

Suggested fields: `id`, `bill_id`, `public_status`, `summary`, `final_result`, `vote_session_id`, `published_at`, `published_by_user_id`, `last_corrected_at`.

Relationships: Belongs to `Bill`; may reference final `VoteSession`.

Constraints: Must not include private rejected draft notes or open-vote data.

Notes for future implementation: Public archive should read from this public-safe representation or equivalent filtered API.

## AuditLog
Purpose: Tracks sensitive actions and corrections.

Suggested fields: `id`, `actor_user_id`, `action_type`, `entity_type`, `entity_id`, `old_value`, `new_value`, `reason`, `created_at`, `metadata`.

Relationships: Belongs to actor `User`; references entities by type and ID.

Constraints: Required for accept/reject decisions, rejected draft notes, committee corrections, vote corrections, status overrides, and publication corrections.

Notes for future implementation: Audit logs should be append-only.

## Recommended Mock Data Files
```txt
lib/mock/users.ts
lib/mock/senators.ts
lib/mock/committees.ts
lib/mock/bills.ts
lib/mock/bill-revisions.ts
lib/mock/committee-reports.ts
lib/mock/meetings.ts
lib/mock/agenda-items.ts
lib/mock/vote-sessions.ts
lib/mock/vote-records.ts
lib/mock/audit-logs.ts
lib/workflow.ts
lib/voting.ts
```
