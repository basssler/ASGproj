# First Senate meeting launch

## Current readiness

The first-meeting release is implemented locally. It is **not yet connected, deployed, or approved for official voting**. Hosted Auth, private-key provisioning, real records, hosted concurrency, and the meeting-room rehearsal remain launch gates. Successor handoffs and a second maintainer are deferred by the owner; they are not first-meeting gates.

Read-only dashboard inspection on September 4, 2026 verified project `ktdiekjatftzyzeseqzq` in ASGproj Free, region us-east-2, PostgreSQL 17.6.1.166. The schema picker contained no `senate` schema; `public` had no tables; migration history displayed “Run your first migration.” Existing Auth/system schemas are preserved. Self-signup was enabled, email confirmation enabled, and anonymous sign-in disabled. No remote settings or data were changed.

## Release behavior

Ordinary bills/resolutions only. Chair and Pro Tempore operate opening/closure; only Chair certifies and publishes. The exact accepted revision and final committee report remain mandatory. Technical Admin is not a voting officer.

Officers save attendance against the current active voting roll. Opening freezes names, constituency, committee, eligible voters, attendance, and the quorum denominator. The regular roll excludes technical Admin and the Chair's exceptional ballot. The supplied official roster must accurately identify ordinary senators and the Chair; never use the demo roster as evidence. Quorum is floor(ordinary roll / 2) + 1. Attendance must meet it to open; ordinary submitted ballots must meet it for a valid result. Yes/No/Abstain/Present count toward participation, while only Yes/No determine passage. A Chair exception does not manufacture quorum.

Session phases are Pending → Open → Closing → Closed. Closing is a session subphase: the bill stays Live Vote Open while ordinary ballots are locked and the Chair exception is resolved. The timer is advisory. During Closing, only a single Chair Yes/No ballot that can cause or break a tie is accepted, with a reason. Officers record the decision/waiver when finalizing closure. No reopening, late ballots, elections, secret ballots, or special thresholds are supported.

Public responses contain aggregate submitted count, quorum information, motion, timer and status only until certification. Operators cannot inspect other choices or totals while Open/Closing. After close, officers/Admin can review locked results; Chair explicitly certifies/publishes. A public roll-call row with no ballot says “No ballot submitted,” not “Absent.” Admin corrections change an existing ballot only, retain immutable original history, and require Chair recertification. Earlier certified revisions remain visible and labeled when a correction is pending.

Public HTTP: `GET /api/public/voting` and `GET /api/public/voting/:id`.
Private HTTP: `GET /api/voting`, `GET /api/voting/:id`, and `POST /api/voting/:id/{open,ballot,begin-close,chair-ballot,close,publish,correct}`. Attendance uses `POST /api/meetings/:id/attendance`.
Commands require a UUID requestId, operator expectedVersion or expectedBallotVersion, and the action's required fields. Repeat identical request IDs acknowledge the original action; changed reuse conflicts. A server-confirmed 401 may trigger session refresh and a retry; network failures never automatically retry mutations.

Authentication is cookie-only at runtime: access and refresh credentials are HttpOnly, same-origin cookies and are never retained in browser storage or sent in browser-managed Authorization headers. Each database action additionally verifies that the JWT session identifier remains present in `auth.sessions`, so a revoked session cannot keep acting merely because its access JWT has not yet expired. Failed sign-ins are throttled by normalized email and source IP without imposing a shared campus-wide ten-attempt cap.

## Security checkpoint — owner participation required

These are the concrete proposed settings. Wait for Max at each account/security step:

1. Authentication → Sign In / Providers: turn **Allow new users to sign up OFF**; retain **Confirm email ON**, **Anonymous sign-ins OFF**, Email ON, and unused providers OFF.
2. Preserve the private `senate` schema outside exposed Data API schemas. The migrations enable RLS, revoke browser table/helper access, and grant only documented public RPCs. Review these grants before applying them.
3. Enter credentials into private local/process configuration, never this document, public code, chat, screenshots, or logs. Runtime needs only project URL and publishable key. Provisioning separately needs the database-owner connection and Supabase secret key.
4. After the Render address exists, set Auth Site URL and the invitation redirect to that exact HTTPS root. No broad production wildcard. Owner handles account login, MFA, passwords, key access, and recovery settings.

Ordinary senators get application accounts, not organization/dashboard access. Neither university SSO nor IT approval is assumed.

## Deployment checkpoint

`render.yaml` defines one Render **Free** Node web service. Build `npm ci --omit=dev`; start `npm run api`; bind HOST=0.0.0.0; production cookie/security settings; health check `/api/ready`; automatic deployments disabled. The readiness endpoint requires database migration version 202609040002; `/api/health` alone proves only that Express is running.

Before external deployment, review the release's exact files and obtain owner authorization for hosting account/repository access and publication. Preserve the existing dirty checkout; do not stage unrelated files, logs, secrets, fixtures, or private roster material. All required prior pre-voting files must be included in the deployable release. Do not point Render at an older commit that lacks those files.

For the migration operator, after credential/security approval:

```powershell
npx supabase link --project-ref ktdiekjatftzyzeseqzq
npx supabase migration list
npx supabase db push --dry-run
# Review exact project/history and both migration files before this write:
npx supabase db push
```

Never use reset, include-seed, or a development seed against this project. Take an independent export before changing any existing application data. Database password entry stays with the owner. The CLI/Docker/pg_dump toolchain still needs to be available for actual cloud migration/export; merely having Docker CLI installed is insufficient.

Set Render's SUPABASE_URL to `https://ktdiekjatftzyzeseqzq.supabase.co`, SUPABASE_PUBLISHABLE_KEY to the approved publishable key, and PUBLIC_APP_ORIGIN to the exact Render HTTPS origin. TRUST_PROXY_HOPS=1 assumes Render's documented single application proxy; validate client-IP handling on the deployed service before inviting the cohort. Start-up rejects a missing/invalid production origin. No service-role key is deployed.

## Official roster and invitations

Obtain meeting date/time/location, current session/number sequence, official UARK emails, officer appointments, voting eligibility, constituency, and committee assignments. Keep the real roster outside source control. The tool schema is:

```json
{
  "projectRef": "ktdiekjatftzyzeseqzq",
  "term": "2026-2027",
  "maintainerEmail": "APPROVED_ADMIN@uark.edu",
  "users": [
    {"email":"PERSON@uark.edu","firstName":"First","lastName":"Last",
     "role":"Senator","votingEligible":true,"constituency":"Official constituency",
     "committeeId":"EXISTING_COMMITTEE_UUID"}
  ]
}
```

Allowed roles: Senator, Committee Chair, Chair of Senate, Pro Tempore, Admin. Include exactly one Chair and Pro Tempore, the approved Admin named by maintainerEmail, and all ordinary senators. committeeId may be null when no assignment applies. Technical Admin votingEligible must be false. Chair's exceptional vote does not require ordinary votingEligible=true.

```powershell
node scripts/provision-roster.js --check PRIVATE_ROSTER.json
# Owner supplies PROVISION_DATABASE_URL, PROVISION_SUPABASE_SECRET,
# PUBLIC_APP_ORIGIN in this provisioning process only; reviews roles first.
node scripts/provision-roster.js --apply PRIVATE_ROSTER.json PRIVATE_INVITATIONS.json
```

Use an owner-controlled private output directory with verified Windows access permissions. Invitation links are credentials: never commit, share a combined file, or paste them into logs. The tool refuses to overwrite an output file and checkpoints incomplete work. It creates Auth invitations, then commits roster/profile assignments and audit entries together; an Auth account without committed roster authority cannot access internal records. Existing provisioned identities are not silently overwritten. If the run fails, inspect its checkpoint and actual Auth/database state before retrying. Do not send links marked incomplete.

Max sends each link individually from his UARK mailbox to its matching verified roster email; the tool sends no email. Recipients choose their own passwords. Test invitation expiry, recovery, campus email link scanning, cookies across refresh, and logout before distributing the cohort. Manual recovery uses the same privileged link-generation workflow with `type: recovery`; a dedicated operator command is provided in `scripts/recover-account.js`. It only acts on an existing active approved roster email.

Assigned committees are stored in the profile; senators confirm that known assignment. An Admin correction must record a reason. The provisional assignment does not count as confirmation.

## Documents, release verification, and meeting day

Accepted PDFs remain separately archived, versioned, read-only public documents, with private drafts kept private. The Chair acceptance form requires a distinct public URL and SHA-256. `scripts/prepare-reading-copy.js` copies a reviewed local PDF into a new archive file and creates its checksum; the owner/custodian approves the actual public sharing location. URL freezing is not proof of immutable remote bytes. Run the existing document manifest verifier after copying the database and all referenced documents into the backup destination.

Run `npm test`. It includes regression, PostgreSQL workflow, HTTP integration, sessions/CSRF, voting/corrections, logical restore, document restore, and roster validation. `npm run validate:voting-http` sends 51 synthetic concurrent ballots and races a change against closure. Its database is PGlite, so it does not prove actual PostgreSQL multi-connection locking, hosted Auth, Internet latency, or campus capacity.

Before official use, run the reviewed disposable PostgreSQL concurrency harness (`npm run validate:concurrency`, separate empty localhost PostgreSQL 17 database only), then a separate hosted rehearsal with real test Auth identities and at least the confirmed roster count. Exercise one open session, all four choices, simultaneous submissions/changes, deadline races, ineligible accounts, private reads, expired sessions, link recovery, connection failure, Chair tie cases, manual close, public certification, correction and recertification. No synthetic bills or votes become official records. Export and restore database/Auth linkage plus document bytes in an isolated environment and compare records/public output before relying on the backups.

Target access T−7 days, officer/phone/projector rehearsal T−2 days, official agenda no later than T−12 hours, and availability/roster check T−30 minutes. No meeting date is currently confirmed. Check Supabase is active and open Render before the meeting; both free-service limits and actual network failures remain possible. Keep an exported agenda and roster for the existing Senate procedure. Never merge an interrupted electronic session with an external vote silently.

Rollback: stop using electronic voting, preserve the database/audit/document export, and revert only the application release to a tested compatible version. Do not roll the database back by deleting official ballots, reverting grants indiscriminately, or replaying seeds. A prior pre-voting app can disable voting while preserving the new tables; it is not a substitute for finishing an open session through an approved records procedure.

Sources: [Render Free](https://render.com/docs/free), [Supabase invitation links](https://supabase.com/docs/reference/javascript/auth-admin-generatelink), [Supabase backups](https://supabase.com/docs/guides/platform/backups).
