# UI Page Architecture

This document specifies the page-based routing structure of the ASG Senate Legislative Portal. The application uses a hash-based router that restricts views according to role-based permission rules and keeps workflows clean and isolated.

## Route List and Page Purpose

### 1. Dashboard (`#/dashboard`)
- **Purpose**: High-level system overview.
- **Content**: Stat cards (Active Bills, Awaiting Review, Next Agenda, Votes Scheduled, Senators Present, Committees Active), upcoming meeting teaser, senator's committee teaser, and quick action cards.
- **Forbidden**: Detailed meeting agendas, live voting forms, bill review controls, admin correction inputs.
- **Access**: All internal users.

### 2. Senator Onboarding (`#/onboarding`)
- **Purpose**: Verify senator details and confirm assigned committee.
- **Content**: Profile detail list, assigned committee confirmation block with active confirmation button.
- **Wording Rules**: Must use `Confirm Assigned Committee` and `Confirm the committee you have already been assigned to.`. Must NOT contain `Apply for a committee`, `Choose your committee`, or `Request committee placement`.
- **Access**: All Senators (Committee Chairs, Chair of Senate, Pro Tempore, Admin).

### 3. Committee Directory (`#/committees`)
- **Purpose**: Directory list of all standing committees.
- **Content**: Roster grid showing committee description, chair, active legislation count, report count, and members.
- **Access**: All internal users (Public Viewer sees public-safe version if needed).

### 4. Committee Detail (`#/committees/:committeeId`)
- **Purpose**: Roster and work summary of a single committee.
- **Content**: Description, meeting time, member list, and table of referred bills and reports submitted by the committee.
- **Access**: All internal users.

### 5. Legislation Tracker (`#/legislation`)
- **Purpose**: List and search filed legislation.
- **Content**: Search field, bill table showing bill number, title, sponsor, committee, status chip, and last updated timestamp.
- **Forbidden**: Draft submission form, voting control panel, review queue.
- **Access**: All internal users.

### 6. New Bill Submission (`#/legislation/new`)
- **Purpose**: Form to draft and propose a new bill.
- **Content**: Title input, bill type select, summary, document url, notes to reviewers.
- **Access**: Senators (must have confirmed committee).

### 7. Bill Detail (`#/legislation/:billId`)
- **Purpose**: Comprehensive legislative detail and timeline for a single bill.
- **Content**: Sponsors, committee, timeline status event log, revisions list. Displays context-appropriate action buttons (e.g., Chair First/Second reading preparation or Committee Chair report submission form) depending on the current user.
- **Access**: All internal users.

### 8. Chair Review Queue (`#/review`)
- **Purpose**: Route filed drafts for First Reading.
- **Content**: List of drafts awaiting Pro Tempore filing or Chair accept/reject decisions.
- **Required**: Reject panel must require notes. Pro Tempore cannot accept/reject.
- **Access**: Chair of Senate, Pro Tempore, Admin.

### 9. Meetings List (`#/meetings`)
- **Purpose**: View upcoming and past Senate sessions.
- **Content**: Table showing meeting date, location, agenda status (Published/Draft), and link to agenda.
- **Access**: All internal users.

### 10. Meeting Agenda (`#/meetings/:meetingId/agenda`)
- **Purpose**: Meeting agenda sections.
- **Content**: Title, date, location, quorum statistics, and list of items divided into 12 required agenda sections. Sidebar contains a compact card linking to Voting Control.
- **Forbidden**: Full live voting control panel, senator voting buttons, roll-call forms, public pop-out panel.
- **Access**: All internal users.

### 11. Live Voting Control Panel (`#/voting/control`)
- **Purpose**: Operators view to open/close scheduled voting sessions.
- **Content**: Scheduled vote session list, current open vote timer, Operator Open/Close controls.
- **Access**: Chair of Senate, Pro Tempore, Admin.

### 12. Senator Voting Screen (`#/voting/senator`)
- **Purpose**: Active voting portal for senators.
- **Content**: Live open vote sessions, voting buttons (Yes, No, Abstain, Present), and blocked status explanations (e.g., inactive senator, already voted).
- **Access**: Senators.

### 13. Public Pop-Out Voting Window (`#/voting/public-popout`)
- **Purpose**: Projection view for live vote sessions.
- **Content while open**: Current motion, bill title, timer, vote count submitted, quorum status. (Yes/No totals and individual choices are hidden).
- **Content after close**: Final Pass/Fail result, Yes/No/Abstain/Present totals, public roll-call table.
- **Access**: Everyone (Public & Internal).

### 14. Public Archive (`#/public/archive`)
- **Purpose**: Directory of published, public-safe records.
- **Content**: Search, committee and result filters, list of passed/failed public records.
- **Forbidden**: Rejected drafts, private notes, open vote totals, internal audit data.
- **Access**: Everyone.

### 15. Public Bill Detail (`#/public/bills/:billId`)
- **Purpose**: Public view of a single published record.
- **Content**: Final Pass/Fail, vote totals, roll-call, public-safe committee reports.
- **Access**: Everyone.

### 16. Admin Dashboard (`#/admin`)
- **Purpose**: High-level administrative audit and database correction overrides.
- **Content**: Correct Senator active status form, Correct Committee Assignment form, Correct Bill Metadata form, Closed Vote Correction form, Public Record Correction form, Senator roster status summary.
- **Access**: Admin only.

### 17. Audit Log (`#/admin/audit-log`)
- **Purpose**: Append-only log of sensitive overrides.
- **Content**: Table showing action type, target entity, actor user ID, reason, and timestamp.
- **Access**: Admin only.

### 18. Workflow Exceptions (`#/admin/workflow-exceptions`)
- **Purpose**: Scanner checking for database anomalies and status contradictions.
- **Content**: Warning panels detailing invalid workflows (e.g., missing reports, totals mismatches).
- **Access**: Admin only.

---

## Role Visibility Matrix

| Route | Public Viewer | Senator | Committee Chair | Chair of Senate / Pro Tempore | Admin |
|---|---|---|---|---|---|
| `#/dashboard` | ❌ (Redirects) |  |  |  |  |
| `#/onboarding` | ❌ (Redirects) |  |  |  |  |
| `#/committees` | ❌ (Redirects) |  |  |  |  |
| `#/committees/:id`| ❌ (Redirects) |  |  |  |  |
| `#/legislation` | ❌ (Redirects) |  |  |  |  |
| `#/legislation/new`| ❌ (Redirects) |  |  |  |  |
| `#/legislation/:id`| ❌ (Redirects) |  |  |  |  |
| `#/review` | ❌ (Redirects) | ❌ (Redirects) | ❌ (Redirects) |  |  |
| `#/meetings` | ❌ (Redirects) |  |  |  |  |
| `#/meetings/:id/agenda`| ❌ (Redirects) |  |  |  |  |
| `#/voting/control`| ❌ (Redirects) | ❌ (Redirects) | ❌ (Redirects) |  |  |
| `#/voting/senator`| ❌ (Redirects) |  |  |  | ❌ (Redirects) |
| `#/voting/public-popout`|  |  |  |  |  |
| `#/public/archive`|  |  |  |  |  |
| `#/public/bills/:id`|  |  |  |  |  |
| `#/admin` | ❌ (Redirects) | ❌ (Redirects) | ❌ (Redirects) | ❌ (Redirects) |  |
| `#/admin/audit-log`| ❌ (Redirects) | ❌ (Redirects) | ❌ (Redirects) | ❌ (Redirects) |  |
| `#/admin/workflow-exceptions`| ❌ (Redirects) | ❌ (Redirects) | ❌ (Redirects) | ❌ (Redirects) |  |
