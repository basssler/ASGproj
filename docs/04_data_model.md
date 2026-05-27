# Data Model

This is the MVP-oriented data model for the ASG Senate Legislative Portal. Field names may change during implementation, but entity meaning and relationships should remain stable unless the decision log is updated.

## User
Purpose: Represents an authenticated account or mock user session.

Suggested fields: `id`, `email`, `display_name`, `role`, `is_active`, `created_at`, `updated_at`.

Relationships: May have one `SenatorProfile`.

## SenatorProfile
Purpose: Stores Senate-specific profile and voting eligibility data.

Suggested fields: `id`, `user_id`, `first_name`, `last_name`, `uark_email`, `constituency`, `senate_role`, `term`, `active_status`, `voting_eligible`, `profile_confirmed_at`, `created_at`, `updated_at`.

## Committee
Purpose: Represents an ASG Senate standing committee.

Suggested fields: `id`, `name`, `description`, `chair_senator_profile_id`, `is_active`, `meeting_time`, `created_at`, `updated_at`.

## CommitteeMembership
Purpose: Records a senator's confirmed committee assignment.

Suggested fields: `id`, `senator_profile_id`, `committee_id`, `committee_role`, `confirmation_status`, `confirmed_at`, `corrected_by_user_id`, `correction_reason`, `created_at`, `updated_at`.

Constraint: Senators confirm assigned committees; they do not apply for committees.

## Bill
Purpose: Represents a bill, resolution, amendment, or related legislative item.

Suggested fields: `id`, `bill_number`, `title`, `bill_type`, `sponsor_senator_profile_id`, `assigned_committee_id`, `status`, `current_revision_id`, `first_reading_meeting_id`, `second_reading_meeting_id`, `committee_report_id`, `final_result`, `public_record_published_at`, `created_at`, `updated_at`.

Constraints: Status must match `docs/02_asg_legislative_workflow.md`. Final result must attach to the bill record in a later milestone.

## BillRevision
Purpose: Stores submitted draft versions and accepted bill versions.

Suggested fields: `id`, `bill_id`, `revision_number`, `document_url`, `plain_english_summary`, `change_summary`, `notes_to_reviewers`, `created_by_user_id`, `accepted_for_first_reading_at`, `created_at`.

Constraint: Accepted revision should be frozen for First Reading. Rejected revisions remain private for MVP.

## BillStatusEvent
Purpose: Provides an auditable timeline of bill state changes.

Suggested fields: `id`, `bill_id`, `from_status`, `to_status`, `actor_user_id`, `reason`, `notes`, `created_at`.

Constraint: Sensitive transitions such as filing, rejection, acceptance, referral, report submission, and vote scheduling must be recorded.

## CommitteeReport
Purpose: Stores the committee report required before Second Reading/vote scheduling.

Suggested fields: `id`, `bill_id`, `committee_id`, `report_title`, `recommendation`, `report_text`, `amendments_summary`, `status`, `submitted_by_user_id`, `submitted_at`, `delivered_before_second_reading_at`, `created_at`, `updated_at`.

Constraints: Report recommendation must be Pass, Pass with Amendments, Do Not Pass, or Hold. First Reading completion does not require a committee report. Second Reading/vote scheduling does require a submitted committee report reference.

## Meeting
Purpose: Represents a Senate meeting.

Suggested fields: `id`, `title`, `meeting_date`, `start_time`, `location`, `status`, `agenda_published_at`, `quorum_required`, `senators_present_count`, `created_at`, `updated_at`.

Constraint: Quorum for Senate meetings is one-half of senators on roll unless future docs update the rule.

## AgendaItem
Purpose: Represents an item on a meeting agenda.

Suggested fields: `id`, `meeting_id`, `bill_id`, `section`, `motion_text`, `order_index`, `status`, `notes`, `created_at`, `updated_at`.

Sections should include Call to Order, Roll Call, Approval of Minutes, Special Orders, Public Comment, Old Business, New Business, First Readings, Committee Reports, Second Readings / Scheduled Votes, Announcements, and Adjournment.

## VoteSession
Purpose: Represents a future live or closed vote on a specific motion. In Milestone 4, this is only a pending shell created during Second Reading/vote scheduling.

Suggested fields: `id`, `meeting_id`, `agenda_item_id`, `bill_id`, `bill_revision_id`, `committee_report_id`, `motion_text`, `motion_type`, `status`, `opened_by_user_id`, `closed_by_user_id`, `opened_at`, `closed_at`, `timer_seconds`, `quorum_required`, `quorum_met`, `yes_count`, `no_count`, `abstain_count`, `present_count`, `final_result`, `published_at`, `created_at`, `updated_at`.

Constraint: Milestone 4 vote sessions remain Pending only. Milestone 5 vote sessions use Pending, Open, and Closed; `Live Vote Open` remains a bill lifecycle status, not a VoteSession status.

## VoteRecord
Purpose: Records one senator's current vote choice for one vote session in a later milestone.

Suggested fields: `id`, `vote_session_id`, `senator_profile_id`, `choice`, `is_current`, `submitted_at`, `updated_at`, `corrected_by_user_id`, `correction_reason`.

## PublicBillRecord
Purpose: Stores the public-facing final record for a bill in a later milestone.

Suggested fields: `id`, `bill_id`, `public_status`, `summary`, `final_result`, `vote_session_id`, `published_at`, `published_by_user_id`, `last_corrected_at`.

## AuditLog
Purpose: Tracks sensitive actions and corrections.

Suggested fields: `id`, `actor_user_id`, `action_type`, `entity_type`, `entity_id`, `old_value`, `new_value`, `reason`, `created_at`, `metadata`.

Constraint: Audit logs should be append-only.

## Recommended Mock Data Files
```txt
lib/mock/users.js
lib/mock/senators.js
lib/mock/committees.js
lib/mock/bills.js
lib/mock/bill-revisions.js
lib/mock/bill-status-events.js
lib/mock/committee-reports.js
lib/mock/meetings.js
lib/mock/agenda-items.js
lib/mock/vote-sessions.js
lib/mock/audit-logs.js
lib/workflow.js
```
