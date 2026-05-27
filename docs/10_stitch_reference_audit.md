# Stitch Reference Audit

This file explains what the uploaded Stitch prototype contains and how Codex should use it.

## Uploaded Stitch Zip
Original uploaded file:

`stitch_asg_senate_legislative_portal.zip`

Raw extracted Stitch output is included in:

`/stitch_output/`

Reference screenshots are included in:

`/assets/reference/`

## Screens Stitch Already Made

### 1. Login / Welcome
Reference:

`/assets/reference/stitch-01-login-welcome.png`

Use this for:

- Landing/login tone
- Institutional branding
- Maroon/white style

### 2. Senator Onboarding
Reference:

`/assets/reference/stitch-02-senator-onboarding-confirm-profile.png`

Use this for:

- Profile confirmation layout
- Committee confirmation section
- Form/card hierarchy

Check carefully:

- The wording must say Confirm Assigned Committee.
- It must not imply committee application.

### 3. Main Dashboard
Reference:

`/assets/reference/stitch-03-main-dashboard.png`

Use this for:

- Dashboard layout
- KPI cards
- Recent legislation table
- Committee summary card

### 4. Legislation Tracker
Reference:

`/assets/reference/stitch-04-legislation-tracker.png`

Use this for:

- Table structure
- Filters
- Status chips
- Search layout

### 5. Submit New Bill
Reference:

`/assets/reference/stitch-05-submit-new-bill.png`

Use this for:

- Bill submission form
- Notes to Pro Tempore and Chair
- Draft document placeholder

### 6. Admin Review Queue
Reference:

`/assets/reference/stitch-06-admin-review-queue.png`

Use this for:

- Pro Tempore filing and Chair review workflow
- Accept/return for revision UI
- Review notes panel

## Screens Still Needed
Codex must create these using the same style:

1. Bill Detail Page
2. Committee Directory
3. Meeting Agenda
4. Internal Live Voting Screen
5. Public Pop-Out Live Vote Window
6. Vote Results / Public Vote Record
7. Members / Senator Directory
8. Public Portal

## How To Use Stitch Code
The Stitch `code.html` files may be useful for visual translation, but do not paste them blindly into the final app.

Preferred approach:

1. Study the screenshots and HTML structure.
2. Rebuild the UI as Next.js/React components.
3. Use shared components for layout, cards, buttons, chips, and tables.
4. Keep workflows controlled by centralized mock data.

## Main Risk
Stitch made good-looking screens, but it does not enforce product logic.

Codex must preserve these rules:

- Bills are filed by the Pro Tempore and accepted/rejected for First Reading by the Chair of Senate.
- Accepted bills go to First Reading.
- First Reading does not require a committee report.
- After First Reading, the Chair refers bills to committee.
- Committee report is required before Second Reading/vote scheduling.
- Public votes are shown after closing.
- Public pop-out hides totals while open.
- Committee assignment is confirmation, not application.
