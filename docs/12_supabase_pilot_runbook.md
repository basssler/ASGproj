# Supabase Free pilot runbook

> First-meeting update: use `docs/13_first_meeting_launch.md` for the current operational release and owner checkpoints. Its approved live-voting/manual-invitation/session behavior supersedes the earlier pre-voting setup below. Handoff appointments and a second maintainer are deferred and are not first-meeting launch gates. No hosted deployment or cloud migration has yet been verified.

This is the deployment and continuity handoff for the pre-voting backend milestone. It is a set of prepared steps, not evidence that a Supabase project, SMTP service, application host, or remote connection has been configured. Local implementation is authorized. Creating cloud resources, running remote migrations, publishing the application, buying services, and pushing commits still require explicit authorization.

## Architecture and scope

The existing Express application serves the pilot interface and `/api` from one origin. Express verifies bearer sessions with Supabase Auth and forwards the verified user's access token to PostgREST RPCs. PostgreSQL owns workflow validation, row locks, numbering constraints, and atomic status/audit events. The application does not need a `service_role` key, Supabase secret key, or database password at runtime.

Application records live in the private `senate` schema. Do not add that schema to the Data API's exposed schemas. Browser roles have no direct table privileges; RLS is enabled as another boundary. Only deliberately granted public-schema RPCs expose data, and their private helpers validate the current Auth UUID against the server-maintained roster and roles. A security-definer RPC is privileged database code: retain its fixed search path, explicit authorization, and narrow grants when changing it.

The static demonstration remains separate and may show later voting prototypes. The pilot ends at Second Reading scheduling with a pending session shell. It has no active voting, ballots, real-time vote transport, final vote publication, or public roll call. Kevin Deepak's [ASG Service Portal](https://github.com/deepakuark-cmd/ASG-Service-Portal) remains a separate repository and system; no data migration or synchronization is included.

## Free plan facts checked 2026-09-04

| Item | Current official allowance or restriction | Pilot implication |
| --- | --- | --- |
| Database | 500 MB per project | Inspect database size weekly. At the limit the Free database can become read-only. |
| Auth | 50,000 monthly active users | This capacity does not establish Senate membership or university identity. |
| Transfer and Storage | 5 GB egress, 5 GB cached egress, 1 GB file storage | Track transfer if public documents or public reads grow. |
| Project count | Two active Free projects | Budget one isolated test environment and one pilot; do not mix fixtures into the pilot. |
| Availability | Low database activity over seven days may cause pausing | Resume and verify before each planned pilot session; prepare a procedural fallback. |
| Recovery | No Free automatic backups or point-in-time recovery | Maintainers must export and verify independent backups. |

Sources: [Supabase pricing](https://supabase.com/pricing), [database size and read-only behavior](https://supabase.com/docs/guides/platform/database-size), [database backups](https://supabase.com/docs/guides/platform/backups). These are a dated snapshot; recheck before approving the pilot or a funding request.

Supabase's current [pausing documentation](https://supabase.com/docs/guides/platform/free-project-pausing) says even lightly used Free projects can pause. The owner receives warning/confirmation emails. A paused project can currently be resumed from the dashboard within one year of pausing. That provider recovery window is not a backup policy. Do not rely on artificial keepalive traffic as an availability guarantee.

Free is appropriate for development and a small supervised pilot with an independent records procedure. It is not sufficient evidence of readiness for deadline-critical Senate operations. Any official acceptance, posting, agenda, or reporting deadline continues to need a responsible officer and an established fallback while the pilot is evaluated.

## Ownership before real records

Actual people, organization account, region, host, SMTP provider, and archival destination have not been confirmed. Complete and retain this register outside public source control:

| Responsibility | Appointment required | Access |
| --- | --- | --- |
| ASG accountable owner | Named ASG officer or approved institutional custodian | Supabase organization ownership, billing/funding decisions, records policy |
| Primary technical maintainer | Named person and term/end date | Migrations, application host, roster bootstrap, exports |
| Backup maintainer | Different named person and term/end date | Independently tested recovery access and restore drill |
| Legislative records custodian | Chair/Pro Tempore or designated records officer | Accepted document versions, publication checks, archive completeness |
| Successor | Named before turnover | Runbook, recovery rehearsal, account handoff |

Use individual maintainer accounts with MFA and secured recovery methods; do not share a personal account or store recovery codes in the repository. Ordinary senators receive application Auth accounts, not Supabase organization membership. Record who can approve roster changes, pilot start/stop, restoration, and future expenditure. University IT approval and UARK tenant access have not been established by this milestone.

## Local review

Use Node 22.13 or newer as required by `package.json`, install the lockfile dependencies with `npm ci`, then run `npm test`. The existing static demonstration starts with `npm start` at `http://localhost:4173`; its role selector and records are demonstrations only.

To review the actual pilot interface and SQL locally without Supabase credentials, start the isolated fixture server in a dedicated PowerShell terminal:

```powershell
$env:NODE_ENV = 'test'
node scripts/fixtures/pilot-review-server.js
```

Open `http://127.0.0.1:4317`. Synthetic account emails are `author@example.invalid`, `sponsor@example.invalid`, `chair@example.invalid`, `proTempore@example.invalid`, `committeeChair@example.invalid`, `admin@example.invalid`, and `unconfirmedCommittee@example.invalid`; each uses the deliberately public fixture password `local-review-only`. This server uses in-memory PGlite and simulated login. Restarting discards all actions. It never connects to Supabase and must not be deployed or used with real records. Password invitation/recovery flows are not simulated. Stop it with Ctrl+C and close that terminal before using a real pilot environment.

For the Supabase-backed interface, supply the environment in `.env.example` through an ignored local `.env` or the process environment, then use `npm run pilot` (local `.env`) or `npm run api` (process environment). Missing Supabase configuration must fail closed. A local Express process pointed at a remote project still reads/writes that remote database; it is not an isolated local database.

`npm run validate:postgres` executes the actual migration and database functions in PGlite with test-only Auth claim scaffolding and separate fixtures. Its 20 workflow checks include logical application-data export/replay into a freshly migrated engine, exact record comparisons, preserved revisions/public output/audit history, denied private-table access, and stale-action rejection after restore. `npm run validate:integration` adds nine complete Express HTTP-to-PostgreSQL scenarios with simulated identity. `npm run validate:documents` independently restores a local file archive and detects corruption/privacy/path/inventory errors. These checks do not verify hosted Supabase Auth, SMTP delivery, PostgREST configuration, network behavior, database upgrade compatibility, `pg_dump`, or actual simultaneous connections. Full hosted acceptance checks remain listed below.

## Prepared Supabase Free setup

Execute this section only after the exact organization/project and remote work are authorized. No paid upgrade is implied.

1. The appointed owner creates a Free organization/project using the approved name and region. Store the database password in the approved secret manager. Record project reference, creation date, plan, region, and ownership. Do not put credentials in an issue, screenshot, shell transcript, or committed configuration.
2. Install an approved Supabase CLI version and Docker for CLI database tooling. The repository includes `supabase/config.toml` with automatic seeding disabled, private `senate` excluded from exposed schemas, and local public/anonymous signup disabled. These local settings do not configure hosted Auth. Before a full local Supabase stack rehearsal, set `db.major_version` to match the authorized remote database's `SHOW server_version` result; no remote version has been verified. Inspect `supabase/migrations` in lexical order, and confirm the deployment checkout/commit and no fixture files are included. Link to the specifically authorized project. Run the dry run before applying, and inspect every proposed migration:

   ```powershell
   supabase login
   supabase link --project-ref '<authorized-project-reference>'
   supabase db push --dry-run
   # Remote mutation: run only after the migration plan/project are authorized.
   supabase db push
   ```

   A CLI dry run needs configuration and database access; it was not performed against a remote project during local implementation. Do not use `--include-seed`, paste development seeds into SQL Editor, or run a remote reset. Preserve migration history in future updates. Reference: [Supabase CLI migration workflow](https://supabase.com/docs/guides/local-development/cli-workflows).
3. Keep `senate` out of exposed Data API schemas. Keep the `public` API schema available for the migration's explicitly granted RPCs. Inspect database grants and the Supabase Security Advisor. Confirm anonymous/authenticated direct access to private tables is denied, including requests attempting a schema switch. Keep the migration's RPC and private-helper grants intact.
4. In Authentication configuration, disable new user signups and anonymous sign-ins. Keep the Email provider enabled and require email confirmation. Do not enable unapproved OAuth/SSO providers. Disabling self-signup restricts sign-in to existing accounts; verified email possession does not prove university affiliation or Senate eligibility. [Auth general configuration](https://supabase.com/docs/guides/auth/general-configuration), [email/password Auth](https://supabase.com/docs/guides/auth/passwords).
5. Configure an approved custom SMTP sender and verify domain/sending permissions. Supabase's default email sender only sends to project team addresses and currently allows two messages per hour; it is intended for limited testing. Do not add senators to the organization to bypass that restriction. Custom SMTP initially has a documented 30-message/hour limit; review limits and stagger pilot invitations. SMTP provider choice, domain configuration, and any purchase require separate authorization. [Supabase SMTP setup](https://supabase.com/docs/guides/auth/auth-smtp).
6. Set Auth Site URL to the exact intended application origin. Allow only the local review callback and approved deployed callback URL, with no broad production wildcard. Use the app root for the invite/recovery redirect so the pilot can consume the callback, remove tokens from the URL, and present password setup. Send one test invitation, provision its roster row following step 7, and finish password setup before inviting the cohort. Verify redirects, rejected/expired links, sign-out, password reset, and email confirmation with real test accounts. [Redirect URL configuration](https://supabase.com/docs/guides/auth/redirect-urls).
7. Invite approved users through Authentication > Users. Record each generated Auth user UUID and reconcile it against the current official Senate roster. Bootstrap the application account/profile using the reviewed database-only procedure below before that user completes the app's password-setup callback; password setup also checks the approved roster. Email verification remains required by Auth. Set roles and active eligibility from the official roster; never use `user_metadata`, a browser role selector, or an email suffix as authorization. An Auth account without an approved application roster entry must receive no internal access. If an invitation was opened before roster setup, resend a fresh invite after provisioning and verify the full flow.
8. Create real Senate meetings and assigned committee relationships from confirmed records using the authorized application controls/bootstrap. Have each senator use **Confirm Assigned Committee** and **Confirm the committee you have already been assigned to.** If an assignment is wrong, a maintainer must apply a separately reviewed audited correction; do not silently rewrite membership or broaden a senator's role.
   Confirm the pilot's `ASG-<session>-<sequence>` number format and initial `2026-2027` session with the Chair before accepting official legislation. Published preliminary and official agendas lock further scheduling in this milestone; publication/order changes and final committee-report corrections require a future audited procedure.
9. Run every hosted acceptance check below, retain results with the tested release, and have both maintainers complete backup/restore before using official records.

### Roster bootstrap

The initial application roster is intentionally not derived from signup metadata. Use the official membership record and Auth UUIDs from the configured project. The [migration](../supabase/migrations/202609040001_pre_voting_workflow.sql) defines the columns and eight standing committees. Development names, UUIDs, roles, eligibility, and sample meetings are not a production roster. There is no browser/API role-provisioning function in this milestone: roster identity/role/eligibility changes are reviewed database-owner transactions. The Admin application action only corrects committee membership with a reason/version and an atomic audit event.

After invitation/email verification, the appointed database maintainer bootstraps their own approved application Admin identity in SQL Editor. Replace all placeholders in a private reviewed SQL file; do not commit the actual roster. The UUID must belong to the maintainer performing this initial operation:

```sql
begin;
insert into senate.users (id, display_name, role, is_active)
select id, '<approved maintainer name>', 'Admin', true
from auth.users
where id = '<maintainer-auth-uuid>'::uuid and email_confirmed_at is not null;

insert into senate.audit_logs
  (actor_user_id, action_type, entity_type, entity_id, new_value, reason)
select id, 'bootstrap-admin', 'User', id, to_jsonb(u),
  '<approving officer and dated authorization; database-owner setup>'
from senate.users u where id = '<maintainer-auth-uuid>'::uuid;
commit;
```

Verify exactly one active Admin row and one matching bootstrap audit were created. If the Auth account is not confirmed the insert creates no row; finish identity verification first. For each approved senator, insert `senate.users` with their actual Auth UUID and exact approved role (`Senator`, `Committee Chair`, `Chair of Senate`, or `Pro Tempore`), followed by a profile and an audit entry in the same transaction:

```sql
begin;
insert into senate.users (id, display_name, role, is_active)
values ('<senator-auth-uuid>'::uuid, '<official display name>', '<approved role>', true);
insert into senate.senator_profiles
  (user_id, first_name, last_name, constituency, term, active_status, voting_eligible)
values ('<senator-auth-uuid>'::uuid, '<first>', '<last>', '<official constituency>',
        '2026-2027', 'active', true);
insert into senate.audit_logs
  (actor_user_id, action_type, entity_type, entity_id, new_value, reason)
select '<maintainer-auth-uuid>'::uuid, 'roster-provision', 'User', u.id,
  jsonb_build_object('user', to_jsonb(u), 'profile', to_jsonb(p)),
  '<official roster reference, date, approving officer>'
from senate.users u join senate.senator_profiles p on p.user_id = u.id
where u.id = '<senator-auth-uuid>'::uuid;
commit;
```

Set `senate.committees.chair_senator_profile_id` to the officially assigned chair's profile UUID using another reviewed transaction with old/new values and audit reason. A role label alone does not authorize a chair to report for an arbitrary committee. Senators confirm the committee already assigned to them in the application; Admin can correct a mistaken confirmation. Inspect `senate.settings.current_session` (initially `2026-2027`) and reconcile profile terms before a new term. Record all later role, activity, term, and committee-chair changes in append-only audit entries; never update the official roll silently. Keep actual bootstrap inputs outside the repository and review them with the accountable owner.

## Application hosting and deployment

Supabase supplies database/Auth/Data API services. It does not host this repository's existing static frontend and Express process. Choose a separate host that can run the supported Node version and Express continuously, accept a configured port, provide HTTPS, inject secrets/environment securely, and retain redacted operational logs. Host selection, domain, cost, deployment authorization, and institutional review remain open.

Use the Express pilot entry point and its allowlisted static files from one HTTPS origin. Do not publish the repository root with a generic file server. Deploying only `index.html` or using `npm start` publishes a demonstration and does not connect the operational pilot. Keep test fixtures, SQLite files, migrations, scripts, `.env`, `.git`, and backup directories outside the host's public assets.

Record the release commit/approved local patch, lockfile, Node version, migration identifiers, previous release, environment names, and smoke-test results. Install with `npm ci --omit=dev` for the running app. Configure `SUPABASE_URL` and the publishable/legacy anon API key in the server environment exactly as `.env.example` describes; these do not grant privileged database access. Store database credentials and management tokens only in maintainer tooling. Never configure a Supabase secret/service key in the app or frontend.

Use `npm run api` with host-injected environment. Bind externally only as required by the selected host; local development defaults to loopback. Put TLS in front of the process. Verify the host's proxy settings rather than trusting arbitrary forwarded headers. Use the health endpoint for process readiness and a separate authenticated smoke test for Supabase connectivity. Do not log authorization headers, cookies, passwords, tokens, or request bodies containing drafts.

The pilot keeps the access token in browser memory and requires signing in again after reload or expiry. It has no silent persistent refresh session. Supabase can rate-limit requests from a shared server address. Its [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits) currently include verification at 360/hour/IP and token refresh at 1,800/hour/IP, with burst limits. End-user IP forwarding requires extra secret-key/configuration support absent here; do not casually add a privileged key to solve it. Rehearse the intended cohort's login pattern and display/retry 429 failures without repeated automatic login attempts.

## Backup and restore

### Recovery scope and schedule

Proposed pilot recovery objective: lose no more than one day of application writes and restore during a supervised maintenance window. This is an operating target requiring owner approval and measured drills, not an achieved SLA. Export daily on days with writes, immediately before/after a Senate pilot session, before schema changes, and before maintainer turnover. Retain encrypted backups in two approved locations with independent maintainer access. Set retention/deletion periods with ASG's records custodian; do not invent a records-retention policy.

A complete backup package contains database roles/schema/data (including Auth records), the exact migration/release files, a manifest of referenced documents and their archived bytes, and a separate configuration inventory. Auth SMTP settings, redirect settings, host secrets, domain configuration, and provider account access must be restored separately. Keep secrets in the approved secret manager; the inventory records secret names and recovery responsibility only.

### Database export

Stop pilot writes during the backup window so the separate exports and document manifest represent the same checkpoint. Use the current official [CLI backup/restore procedure](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore). Supabase CLI and Docker are required for the dump. Obtain the connection string from the exact project's Connect panel. Prefer the session pooler on IPv4-only networks, or a direct connection where IPv6 is available; use session port 5432, not transaction port 6543. See [database connections](https://supabase.com/docs/guides/database/connecting-to-postgres).

In a private maintenance shell, inject `SENATE_BACKUP_DB_URL` from the secret manager without echoing it. These commands read the authorized source; they must never be run in a log-capturing public CI job:

```powershell
# Run inside a NEW dated directory in the approved encrypted backup location.
# SENATE_BACKUP_DB_URL is injected securely; do not paste its value here.
supabase db dump --db-url $env:SENATE_BACKUP_DB_URL --file roles.sql --role-only
if ($LASTEXITCODE -ne 0) { throw 'Role export failed; backup incomplete.' }
supabase db dump --db-url $env:SENATE_BACKUP_DB_URL --file schema.sql
if ($LASTEXITCODE -ne 0) { throw 'Schema export failed; backup incomplete.' }
supabase db dump --db-url $env:SENATE_BACKUP_DB_URL --file data.sql --use-copy --data-only -x 'storage.buckets_vectors' -x 'storage.vector_indexes'
if ($LASTEXITCODE -ne 0) { throw 'Backup command failed; do not mark the backup complete.' }
```

Check each command exit status before continuing; an empty file is not evidence of a successful export. Record SHA-256 checksums, byte sizes, UTC checkpoint time, project reference, database version, migration identifiers, release, table counts, latest audit event, and operator. Inspect that private Senate data and Auth users are included. Maintain an off-site copy: Free does not offer its own automatic-backup entitlement. Storage objects are not in a database dump, only their metadata. [Database backup coverage](https://supabase.com/docs/guides/platform/backups).

### Referenced documents and archived bytes

The current document model stores links. An immutable revision row freezes the URL/metadata, not the content at an external URL. A working Google/Microsoft document can change or disappear without a database change. Before accepting a public reading copy, the records custodian must export the exact submitted version to a separately controlled immutable/read-only archive. The Chair supplies its separate `publicDocumentUrl` and `publicDocumentSha256` during acceptance. The accepted public URL and checksum are preserved on the bill separately from the private revision's `document_url` and become immutable after acceptance. Public responses use only the accepted URL. Keep private working/returned versions restricted; never publish a private working URL in place of the accepted archive copy. The database validates the link/hash format and separation, not the remote file's permissions or unchanged bytes.

Compute the acceptance checksum from the exact archived file bytes with `Get-FileHash -LiteralPath '<archived-file>' -Algorithm SHA256`, convert the digest to lowercase, and enter that same digest on Chair acceptance and in the backup manifest. Verify the file served by the public archive has the same bytes before accepting it. A digest copied from a different revision or a re-exported PDF does not establish that the public reading copy matches the approved draft.

For every revision and linked committee report/supporting document at the checkpoint, save authorized copies from the document provider with their native version identifier where available. Create `documents-manifest.json` recording record/revision ID, original URL, accepted public URL when applicable, archived relative filename, file size, SHA-256, archived-at time, visibility, and custodian. Store the bytes with the package. An inventory of URLs without bytes is an incomplete backup. If Supabase Storage is introduced later, independently export every object and preserve bucket/key/visibility metadata as well; a SQL restore cannot recover Storage bytes.

The offline verifier accepts this manifest format (`sha256` is the actual lowercase digest, not the placeholder below). Set `expectedDocumentCount` from the checkpoint's complete revision/supporting-document inventory, including private copies. Every document has a distinct record ID and archive filename:

```json
{
  "version": 1,
  "expectedDocumentCount": 1,
  "documents": [{
    "recordId": "BillRevision:<actual-revision-uuid>",
    "originalUrl": "https://approved-provider.example/working-document",
    "acceptedPublicUrl": "https://approved-archive.example/immutable-copy.pdf",
    "visibility": "accepted-public",
    "archivePath": "documents/accepted-revision.pdf",
    "sizeBytes": 1234,
    "sha256": "<64-character-lowercase-sha256>",
    "archivedAt": "2026-09-04T12:00:00Z",
    "custodian": "<responsible records custodian>"
  }]
}
```

Use `visibility: "private"` and omit `acceptedPublicUrl` for private copies. Compute the hash with `Get-FileHash -Algorithm SHA256` and normalize to lowercase. Run `node scripts/verify-document-backup.js '<backup-directory>'` before storing the package and after restoring it. It checks file existence, size, checksum, declared count, visibility metadata, and safe archive paths without fetching external URLs. It does not discover missing database references, validate provider access controls, or establish legal archival custody; the records custodian must reconcile those separately. `node scripts/validate-document-backup.js` copies a local fixture archive into a fresh restore directory and verifies detection of corruption, missing files, mismatched inventory, and invalid privacy/path metadata.

Restore the files to a temporary restricted location, verify every checksum and open representative accepted and private documents, then restore approved public archive links without changing accepted contents. Keep a mapping from old links to replacement locations. If locations must change in application records, use a separately reviewed audited correction migration; do not bypass immutable revision protections. Missing permission to export a referenced document must be recorded as a backup gap and resolved before treating that record as recoverable.

### Restore rehearsal and recovery

The local automated engine restore exercise is available through `npm test`. It is a local schema/data recovery check with fixtures. No hosted Supabase restore has been performed, and no PostgreSQL `pg_dump`/`psql` executable or running Docker database was available for a full CLI drill on the implementation machine.

For the full rehearsal, use a separately authorized empty Supabase destination, never overwrite the pilot to test recovery. Follow the current linked official guide, including any current managed-role, `auth`/`storage`, migration-history, and encryption-key prerequisites. This milestone adds no Vault/column-encryption feature. If one is introduced, follow the guide's encryption-key transfer procedure before restoring encrypted data.

1. Verify all package checksums and record source/destination project references. Stop destination application traffic. Configure required extensions and inspect `roles.sql` for provider-managed role/grant conflicts as instructed by Supabase. Do not discard application grants to work around an unexplained restore error.
2. Restore into the empty destination with PostgreSQL client tooling compatible with its version. Inject `SENATE_RESTORE_DB_URL` securely. The following is a remote write requiring approval of the target:

   ```powershell
   psql --dbname $env:SENATE_RESTORE_DB_URL --single-transaction --variable ON_ERROR_STOP=1 --file roles.sql --file schema.sql --command 'SET session_replication_role = replica' --file data.sql
   if ($LASTEXITCODE -ne 0) { throw 'Restore failed; keep the application offline.' }
   ```

3. Restore migration history separately when using the CLI migration workflow, following the official guide's `supabase_migrations` steps. Verify recorded migration IDs against the release. Restore custom Auth/Storage policies/triggers separately if added outside this repository. Managed Auth and Storage schemas/settings must match the destination's Supabase version.
4. Reconfigure Auth URLs, SMTP, API/host environment, and permitted origins. Do not copy browser sessions or rely on old signing keys; require users to sign in again. Rotate exposed credentials and re-establish secrets via the approved secret manager.
5. Restore and verify referenced document bytes as above. Compare all application table counts, revision/public references, numbering, agenda links, immutable event/audit counts, and latest checkpoint event. Confirm private drafts remain inaccessible through both Express and direct PostgREST. Log in using separate test accounts for the required roles and repeat a complete new workflow on designated rehearsal data.
6. Record elapsed restore time, source checkpoint, reconciled/missing records, document checks, denied-access results, operator, and backup maintainer sign-off. Destroy rehearsal resources only with separate authorization and the required records-retention decision. Reopen the pilot only after reconciliation and owner approval.

### Rollback and incident handling

For an application-only regression with a compatible schema, stop writes, restore the previously approved application release/lockfile/environment, and repeat health, auth, and public privacy smoke tests. Do not roll back to the old SQLite prototype server or static role-selector demonstration as an operational fallback.

For a schema/data incident, retain evidence and export current data before recovery. Prefer a reviewed forward-fix migration. If restoration is necessary, recover into an authorized separate project, reconcile post-checkpoint records with the records custodian, then switch the application environment during a scheduled maintenance window. Do not silently discard accepted legislation or audit records. Use the established manual Senate process while service is unavailable.

## Hosted acceptance gate

Keep results distinct from local tests. The pilot remains pending until all of these pass against its actual host and configured Supabase project:

- Sign in/out, invitation/password setup, expired token/link, confirmation, and password-recovery delivery using approved test accounts; self-signup/anonymous access remain disabled.
- An unrostered or deactivated Auth user cannot obtain internal records or perform writes. Forged actor IDs, roles, expired/foreign tokens, and direct private-table reads fail.
- A draft has no number or committee. Only Pro Tempore files it; only Chair accepts/returns/defers it. Rejected/private revisions and notes never appear in public responses, including after a later accepted revision.
- First Reading schedules/completes without a committee report. Referral before completion fails. A Hold preserves the pending state and cannot schedule Second Reading. An eligible final report allows a pending session only.
- Two separate sessions race the same version/number/action: one valid transition commits, the other fails cleanly; neither causes duplicate status or audit events. Force a failed mutation and verify no partial record/audit remains.
- Read-only public queries return the explicit accepted-copy allowlist, and links point to the approved immutable document archive. Prototype vote/detail routes cannot reveal internal data or perform privileged actions.
- Before publication, an anonymous request to `/api/public/meetings` does not expose the draft agenda. After Chair publication, `/api/public/meetings/:meetingId/agenda` returns the published adopted-order agenda with accepted-copy fields only, and the public interface can retrieve it. Both preliminary and official publication lock further scheduling in this milestone.
- Demonstration identities/records and private files are absent from deployed assets/responses. Interface loading, empty, error, and retry behavior works during a denied request and a temporary network outage.
- A complete backup is restored into the authorized rehearsal destination, documents verify, both maintainers can recover access, and realistic cohort sign-in/request volume handles any rate limits.

## Funding triggers and successor handoff

Request an ASG capital-improvements decision before any paid change when: an official deadline requires continuity through quiet weeks; daily manual exports cannot meet the approved loss/restore target; measured database usage reaches 400 MB or forecast growth approaches 500 MB; measured egress/Storage exceeds 80% of its allowance; project isolation needs exceed two active projects; or pilot testing shows performance/support/security requirements unmet on Free. Thresholds here are planning alarms, not automatic upgrade permission. Attach measured usage, downtime/restore evidence, expected users, hosting/SMTP costs, and current vendor quotes. Paid funding is a possible path, not an approved purchase, university endorsement, or authorization to change plans.

Before the maintainer's term ends, appoint the successor and backup, transfer repository/host/organization access through individual accounts, verify MFA recovery, review roles against the new official roll, rehearse export/restore, review public document custody, rotate appropriate credentials, and retire departing maintainer access only after independent access has been tested. Record the release/migrations, unresolved issues, next backup/check dates, project plan, billing contacts, and incident fallback. Do not leave service ownership dependent on a graduating student's private inbox.
