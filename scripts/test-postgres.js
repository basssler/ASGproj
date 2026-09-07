import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createTestDatabase, fixtureIds as id, profileId, asActor, command, rpc, exportApplicationData, restoreApplicationData } from './test-postgres-helpers.js';

const db = await createTestDatabase();
const awaitableSeed = await readFile(new URL('../supabase/seed/development.sql', import.meta.url), 'utf8');
let checks = 0;
async function test(name, fn) {
  await fn();
  checks++;
  console.log(`PASS ${name}`);
}
async function rejects(fn, code, message) {
  await assert.rejects(fn, (error) => (!code || error.code === code) && (!message || message.test(error.message)));
}
const submitInput = (extra = {}) => ({
  requestId: randomUUID(), title: 'Accessible campus route review', billType: 'Bill',
  authorSenatorProfileIds: [profileId(id.author)], sponsorSenatorProfileId: profileId(id.sponsor),
  documentUrl: 'https://documents.example.invalid/private/working-draft',
  plainEnglishSummary: 'Review undergraduate access to campus routes.',
  submissionMethod: 'Online platform', citationsConfirmed: true, numberedLinesConfirmed: true,
  undergraduateScopeConfirmed: true, notesToReviewers: 'PRIVATE REVIEW NOTE', ...extra,
});
const reportInput = (extra = {}) => ({
  recommendation: 'Pass', considerationSummary: 'Committee considered student access.',
  rationale: 'Undergraduate access would improve.', amendmentsSummary: '',
  committeeYesCount: 4, committeeNoCount: 0, committeeAbstainCount: 0,
  isUnanimous: true, majorityReport: 'Written majority report.', minorityReport: '', ...extra,
});
const publicCopy = 'https://documents.example.invalid/public/accepted-reading-copy.pdf';
let bill;
async function move(actor, action, input = {}) {
  const result = await command(db, actor, action, bill.id, { expectedVersion: bill.version, ...input });
  bill = result.bill;
  return result;
}
const auditCount = async () => Number((await db.query('select count(*) as count from senate.audit_logs')).rows[0].count);

try {
  await test('actual PostgreSQL migration installs the full status enum and eight reference committees without pilot legislation', async () => {
    const { rows } = await db.query("select e.enumlabel from pg_enum e join pg_type t on t.oid=e.enumtypid join pg_namespace n on n.oid=t.typnamespace where n.nspname='senate' and t.typname='bill_status' order by e.enumsortorder");
    const { BILL_STATUSES } = await import('../lib/workflow.js');
    assert.deepEqual(rows.map((r) => r.enumlabel), BILL_STATUSES);
    assert.equal((await rpc(db, id.author, 'senate_context')).committees.length, 8);
    assert.equal((await rpc(db, null, 'senate_public_bills')).bills.length, 0);
  });
  await test('anonymous users cannot call internal RPCs or read private tables; every table has RLS', async () => {
    await rejects(() => asActor(db, null, 'select public.senate_context()', [], 'anon'), '42501');
    await rejects(() => asActor(db, id.author, 'select * from senate.bills'), '42501');
    await rejects(() => asActor(db, id.author, "update senate.users set role='Admin'"), '42501');
    await rejects(() => asActor(db, id.author, 'select senate.active_actor()'), '42501');
    const tables = (await db.query("select relname,relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='senate' and c.relkind='r'")).rows;
    assert.ok(tables.length >= 16);
    assert.ok(tables.every((t) => t.relrowsecurity));
    const { rows } = await db.query("select p.proname,has_function_privilege('anon',p.oid,'execute') as anon_execute,has_function_privilege('authenticated',p.oid,'execute') as authenticated_execute from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='senate'");
    assert.ok(rows.every((r) => !r.anon_execute && !r.authenticated_execute));
  });
  await test('missing, inactive, unconfirmed-email, anonymous-Auth, and stale-term accounts fail at database boundary', async () => {
    await rejects(() => rpc(db, randomUUID(), 'senate_context'), 'PT401');
    await rejects(() => rpc(db, id.inactive, 'senate_context'), '42501');
    await db.query('update auth.users set email_confirmed_at=null where id=$1', [id.author]);
    await rejects(() => rpc(db, id.author, 'senate_context'), '42501');
    await db.query('update auth.users set email_confirmed_at=now(),is_anonymous=true where id=$1', [id.author]);
    await rejects(() => rpc(db, id.author, 'senate_context'), '42501');
    await db.query('update auth.users set is_anonymous=false where id=$1', [id.author]);
    await db.query("update auth.users set banned_until=now()+interval '1 day' where id=$1", [id.author]);
    await rejects(() => rpc(db, id.author, 'senate_context'), '42501');
    await db.query('update auth.users set banned_until=null where id=$1', [id.author]);
    await db.query("update senate.senator_profiles set term='2025-2026' where user_id=$1", [id.author]);
    await rejects(() => rpc(db, id.author, 'senate_context'), '42501');
    await db.query("update senate.senator_profiles set term='2026-2027' where user_id=$1", [id.author]);
  });
  await test('committee confirmation is audited, cannot promote a chair or repeat, and Admin correction requires reason/version', async () => {
    const before = await auditCount();
    let { membership } = await command(db, id.unconfirmedCommittee, 'confirm-committee', null, { committeeId: id.otherCommittee });
    assert.equal(membership.committee_role, 'Member');
    assert.equal(await auditCount(), before + 1);
    await rejects(() => command(db, id.unconfirmedCommittee, 'confirm-committee', null, { committeeId: id.committee }), '40001');
    await rejects(() => command(db, id.author, 'correct-membership', null, { committeeId: id.committee, senatorProfileId: profileId(id.unconfirmedCommittee), reason: 'Correction', expectedVersion: 1 }), '42501');
    await rejects(() => command(db, id.admin, 'correct-membership', null, { committeeId: id.committee, senatorProfileId: profileId(id.unconfirmedCommittee), expectedVersion: 1 }), '22023');
    ({ membership } = await command(db, id.admin, 'correct-membership', null, { committeeId: id.committee, senatorProfileId: profileId(id.unconfirmedCommittee), reason: 'Corrected against the official assigned roster.', expectedVersion: 1 }));
    assert.equal(membership.version, 2);
    await rejects(() => command(db, id.admin, 'correct-membership', null, { membershipId: randomUUID(), committeeId: id.committee, senatorProfileId: profileId(id.unconfirmedCommittee), reason: 'Wrong path', expectedVersion: 2 }), '22023');
    await rejects(() => command(db, id.admin, 'correct-membership', null, { committeeId: id.committee, senatorProfileId: profileId(id.unconfirmedCommittee), reason: 'Stale correction', expectedVersion: 1 }), '40001');
  });
  await test('submission rejects forged authority, self-sponsors, inactive sponsors, missing attestations, and unsafe URLs atomically', async () => {
    const before = await auditCount();
    for (const input of [
      submitInput({ actorUserId: id.chair }), submitInput({ role: 'Chair of Senate' }),
      submitInput({ sponsorSenatorProfileId: profileId(id.author) }),
      submitInput({ sponsorSenatorProfileId: profileId(id.inactive) }),
      submitInput({ authorSenatorProfileIds: [profileId(id.sponsor)] }),
      submitInput({ citationsConfirmed: false }), submitInput({ numberedLinesConfirmed: false }),
      submitInput({ undergraduateScopeConfirmed: false }), submitInput({ documentUrl: 'javascript:alert(1)' }),
    ]) await rejects(() => command(db, id.author, 'submit', null, input));
    assert.equal(await auditCount(), before);
    assert.equal((await rpc(db, id.chair, 'senate_bills')).bills.length, 0);
  });
  const firstRequest = submitInput();
  await test('submission persists nullable numbering/referral, immutable revision, author/sponsor relationships, timeline and audit', async () => {
    const before = await auditCount();
    const result = await command(db, id.author, 'submit', null, firstRequest);
    bill = result.bill;
    assert.equal(bill.bill_number, null);
    assert.equal(bill.assigned_committee_id, null);
    assert.equal(result.revisions.length, 1);
    assert.equal(result.authors[0].senator_profile_id, profileId(id.author));
    assert.equal(result.timeline[0].to_status, 'Draft Submitted');
    assert.equal(await auditCount(), before + 1);
    await rejects(() => command(db, id.author, 'submit', null, firstRequest), '23505');
    assert.equal(await auditCount(), before + 1);
    await rejects(() => db.query('update senate.bill_revisions set document_url=$1 where bill_id=$2', ['https://example.invalid/replaced', bill.id]), '42501');
  });
  await test('draft and rejected-revision privacy restricts unrelated Senators and the public while author/sponsor/officers can review', async () => {
    await rejects(() => rpc(db, null, 'senate_public_bill', bill.id), 'P0002');
    await rejects(() => rpc(db, id.committeeChair, 'senate_bill', bill.id), 'P0002');
    assert.equal((await rpc(db, id.committeeChair, 'senate_bills')).bills.length, 0);
    assert.equal((await rpc(db, id.sponsor, 'senate_bill', bill.id)).revisions.length, 1);
    assert.equal((await rpc(db, id.proTempore, 'senate_bill', bill.id)).bill.id, bill.id);
    assert.equal((await rpc(db, id.admin, 'senate_bill', bill.id)).bill.id, bill.id);
  });
  await test('only Pro Tempore files and only Chair accepts/returns; deferral/return notes required and recorded', async () => {
    await rejects(() => move(id.chair, 'file'), '42501');
    await rejects(() => move(id.chair, 'accept', { publicDocumentSha256: 'a'.repeat(64), publicDocumentUrl: publicCopy }), '22023');
    let result = await move(id.proTempore, 'file');
    assert.equal(bill.status, 'Under Chair Review');
    assert.ok(result.timeline.some((e) => e.to_status === 'Filed by Pro Tempore'));
    await rejects(() => move(id.proTempore, 'accept', { publicDocumentSha256: 'a'.repeat(64), publicDocumentUrl: publicCopy }), '42501');
    await rejects(() => move(id.admin, 'reject', { reason: 'Admin cannot decide' }), '42501');
    await rejects(() => move(id.chair, 'defer'), '22023');
    await move(id.chair, 'defer', { reason: 'PRIVATE DEFERRAL NOTE' });
    assert.equal(bill.status, 'Under Chair Review');
    await rejects(() => move(id.chair, 'reject'), '22023');
    await move(id.chair, 'reject', { reason: 'PRIVATE RETURN NOTE' });
    assert.equal(bill.status, 'Rejected for Revision');
    assert.equal((await rpc(db, null, 'senate_public_bills')).bills.length, 0);
  });
  await test('only Senator authors resubmit; prior draft preserved; separate accepted public copy is required and frozen', async () => {
    const revision = submitInput({ documentUrl: 'https://documents.example.invalid/private/revision-two', changeSummary: 'Addressed Chair notes.' });
    delete revision.requestId;
    await rejects(() => move(id.sponsor, 'resubmit', revision), '42501');
    const result = await move(id.author, 'resubmit', revision);
    assert.equal(result.revisions.length, 2);
    assert.equal(result.revisions[0].document_url, firstRequest.documentUrl);
    await move(id.proTempore, 'file');
    await rejects(() => move(id.chair, 'accept'), '22023');
    await rejects(() => move(id.chair, 'accept', { publicDocumentUrl: publicCopy }), '22023');
    await rejects(() => move(id.chair, 'accept', { publicDocumentUrl: publicCopy, publicDocumentSha256: 'not-a-hash' }), '22023');
    await rejects(() => move(id.chair, 'accept', { publicDocumentSha256: 'a'.repeat(64), publicDocumentUrl: revision.documentUrl }), '22023');
    await rejects(() => move(id.chair, 'accept', { publicDocumentSha256: 'a'.repeat(64), publicDocumentUrl: 'file:///private.pdf' }), '23514');
    await move(id.chair, 'accept', { publicDocumentSha256: 'a'.repeat(64), publicDocumentUrl: publicCopy });
    assert.equal(bill.bill_number, 'ASG-2026-2027-001');
    await rejects(() => db.query('update senate.bills set accepted_document_url=$1 where id=$2', ['https://example.invalid/replacement', bill.id]), '42501');
    const publicResult = await rpc(db, null, 'senate_public_bill', bill.id);
    assert.equal(publicResult.acceptedRevision.document_url, publicCopy);
    const text = JSON.stringify(publicResult);
    for (const forbidden of ['PRIVATE', 'private/', 'notes_to_reviewers', 'request_id', 'submitted_by_user_id', 'review_disposition', 'timeline', 'revisions']) assert.ok(!text.includes(forbidden));
    const ordinaryResult = await rpc(db, id.committeeChair, 'senate_bill', bill.id);
    assert.equal(ordinaryResult.revisions.length, 1);
    assert.equal(ordinaryResult.currentRevision.document_url, publicCopy);
    assert.ok(!JSON.stringify(ordinaryResult).includes('PRIVATE'));
    assert.ok(!JSON.stringify(ordinaryResult).includes('private/'));
  });
  let firstMeeting;
  let secondMeeting;
  await test('meeting creation is Chair-only and existing meetings are required for reading schedules', async () => {
    const meeting = { title: 'DEMO First Senate meeting', meetingDate: '2099-09-10T23:00:00Z', location: 'Development room' };
    await rejects(() => command(db, id.proTempore, 'create-meeting', null, meeting), '42501');
    firstMeeting = (await command(db, id.chair, 'create-meeting', null, meeting)).meeting;
    secondMeeting = (await command(db, id.chair, 'create-meeting', null, { ...meeting, title: 'DEMO Second Senate meeting', meetingDate: '2099-09-17T23:00:00Z' })).meeting;
    assert.equal((await rpc(db, null, 'senate_public_agendas')).meetings.length, 0);
    await rejects(() => rpc(db, null, 'senate_public_agenda', firstMeeting.id), 'P0002');
    await rejects(() => move(id.chair, 'schedule-first-reading', { meetingId: randomUUID() }), '22023');
    await rejects(() => move(id.chair, 'refer-committee', { committeeId: id.committee }), '22023');
  });
  await test('First Reading completes without any committee report, then referral records both required states', async () => {
    await move(id.chair, 'schedule-first-reading', { meetingId: firstMeeting.id });
    let result = await move(id.chair, 'complete-first-reading');
    assert.equal(result.reports.length, 0);
    assert.equal(bill.status, 'First Reading Completed');
    result = await move(id.chair, 'refer-committee', { committeeId: id.committee });
    assert.equal(bill.status, 'Committee Report Pending');
    assert.ok(result.timeline.some((e) => e.to_status === 'Referred to Committee'));
    await rejects(() => move(id.chair, 'schedule-second-reading', { meetingId: secondMeeting.id, motionText: 'Adopt.' }), '22023');
  });
  await test('committee reports enforce assigned chair, Hold details, unanimity/minority report, and amendments', async () => {
    await rejects(() => move(id.author, 'committee-report', reportInput()), '42501');
    await rejects(() => move(id.chair, 'committee-report', reportInput()), '42501');
    await rejects(() => move(id.committeeChair, 'committee-report', reportInput({ recommendation: 'Hold' })), '22023');
    await rejects(() => move(id.committeeChair, 'committee-report', reportInput({ isUnanimous: false, committeeNoCount: 1, minorityReport: '' })), '23514');
    await rejects(() => move(id.committeeChair, 'committee-report', reportInput({ isUnanimous: true, committeeNoCount: 1 })), '23514');
    await rejects(() => move(id.committeeChair, 'committee-report', reportInput({ recommendation: 'Pass with Amendments' })), '23514');
    const hold = reportInput({ recommendation: 'Hold', holdReason: 'Additional evidence needed.', holdRequiredAction: 'Consult accessibility staff.', reportAgainByMeetingId: secondMeeting.id });
    let result = await move(id.committeeChair, 'committee-report', hold);
    assert.equal(bill.status, 'Committee Report Pending');
    assert.equal(bill.committee_report_id, null);
    await rejects(() => move(id.chair, 'schedule-second-reading', { committeeReportId: result.reports[0].id, meetingId: secondMeeting.id, motionText: 'Adopt.' }), '22023');
    result = await move(id.committeeChair, 'committee-report', { ...hold, holdReason: 'Still awaiting consultation.' });
    assert.equal(result.reports.length, 2);
  });
  await test('Do Not Pass final report permits Senate scheduling and creates only a Pending vote shell', async () => {
    const result = await move(id.committeeChair, 'committee-report', reportInput({ recommendation: 'Do Not Pass', committeeYesCount: 0, committeeNoCount: 4 }));
    assert.equal(result.reports.length, 3);
    assert.equal(bill.status, 'Committee Report Submitted');
    await rejects(() => move(id.chair, 'schedule-second-reading', { committeeReportId: randomUUID(), meetingId: secondMeeting.id, motionText: 'Adopt.' }), '22023');
    await move(id.chair, 'schedule-second-reading', { committeeReportId: bill.committee_report_id, meetingId: secondMeeting.id, motionText: 'Adopt the accepted reading copy.' });
    const context = await rpc(db, id.chair, 'senate_context');
    assert.equal(context.pendingVoteSessions.length, 1);
    assert.equal(context.pendingVoteSessions[0].status, 'Pending');
    assert.equal(context.agendaItems.length, 2);
    for (const disabled of ['open-vote', 'cast-vote', 'close-vote', 'publish-record']) await rejects(() => move(id.chair, disabled), '22023');
    assert.ok(!JSON.stringify(await rpc(db, null, 'senate_public_bill', bill.id)).includes('vote_sessions'));
    await rejects(() => asActor(db,id.chair,"update senate.vote_sessions set status='Open'"), '42501');
  });
  await test('queued duplicate commands share an expected version: exactly one transition and audit succeeds', async () => {
    let other = (await command(db, id.author, 'submit', null, submitInput({ title: 'Second development bill' }))).bill;
    const before = await auditCount();
    const results = await Promise.allSettled([1, 2].map(() => command(db, id.proTempore, 'file', other.id, { expectedVersion: other.version })));
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal(results.find((r) => r.status === 'rejected').reason.code, '40001');
    assert.equal(await auditCount(), before + 1);
    other = (await rpc(db, id.chair, 'senate_bill', other.id)).bill;
    other = (await command(db, id.chair, 'accept', other.id, { expectedVersion: other.version, publicDocumentSha256: 'a'.repeat(64), publicDocumentUrl: 'https://documents.example.invalid/public/second.pdf' })).bill;
    assert.equal(other.bill_number, 'ASG-2026-2027-002');
    await rejects(() => db.query('insert into senate.bill_number_counters(session,last_number) values ($1,$2)', ['2026-2027', 2]), '23505');
  });
  await test('audit-insert failure rolls back numbering, acceptance, public visibility, and status event as one transaction', async () => {
    let other = (await command(db, id.author, 'submit', null, submitInput({ title: 'Rollback proof' }))).bill;
    other = (await command(db, id.proTempore, 'file', other.id, { expectedVersion: other.version })).bill;
    const before = await exportApplicationData(db);
    await db.exec("create function senate.test_fail_audit() returns trigger language plpgsql as $$begin raise exception 'Simulated durable audit failure'; end$$; create trigger test_fail_audit before insert on senate.audit_logs for each row execute function senate.test_fail_audit()");
    await rejects(() => command(db, id.chair, 'accept', other.id, { expectedVersion: other.version, publicDocumentSha256: 'a'.repeat(64), publicDocumentUrl: 'https://documents.example.invalid/public/rollback.pdf' }), 'P0001');
    await db.exec('drop trigger test_fail_audit on senate.audit_logs; drop function senate.test_fail_audit()');
    assert.deepEqual(await exportApplicationData(db), before);
  });
  await test('numbering advances past 999 without truncation and duplicate bill numbers violate a database constraint', async () => {
    const other = (await rpc(db, id.chair, 'senate_bills')).bills.find((b) => b.title === 'Rollback proof');
    await db.query("update senate.bill_number_counters set last_number=999 where session='2026-2027'");
    const { bill: accepted } = await command(db, id.chair, 'accept', other.id, { expectedVersion: other.version, publicDocumentUrl: 'https://documents.example.invalid/public/thousand.pdf', publicDocumentSha256: 'b'.repeat(64) });
    assert.equal(accepted.bill_number, 'ASG-2026-2027-1000');
    await rejects(() => db.query("insert into senate.bills select (jsonb_populate_record(null::senate.bills,to_jsonb(b)||jsonb_build_object('id',gen_random_uuid(),'request_id',gen_random_uuid()))).* from senate.bills b where b.id=$1", [accepted.id]), '23505');
  });
  await test('official agenda publication records timestamps/audit, uses optimistic version, and locks changes', async () => {
    let meeting = (await rpc(db, id.chair, 'senate_context')).meetings.find((m) => m.id === secondMeeting.id);
    ({ meeting } = await command(db, id.chair, 'publish-agenda', null, { meetingId: meeting.id, publicationType: 'preliminary', expectedVersion: meeting.version }));
    assert.ok(meeting.preliminary_agenda_published_at);
    const other = (await rpc(db, id.chair, 'senate_bills')).bills.find((b) => b.status === 'Accepted for First Reading');
    await rejects(() => command(db, id.chair, 'schedule-first-reading', other.id, { expectedVersion: other.version, meetingId: meeting.id }), '22023');
    ({ meeting } = await command(db, id.chair, 'publish-agenda', null, { meetingId: meeting.id, publicationType: 'official', expectedVersion: meeting.version }));
    assert.ok(meeting.official_agenda_published_at);
    await rejects(() => command(db, id.chair, 'publish-agenda', null, { meetingId: meeting.id, publicationType: 'official', expectedVersion: meeting.version - 1 }), '40001');
    await rejects(() => command(db, id.chair, 'schedule-first-reading', other.id, { expectedVersion: other.version, meetingId: meeting.id }), '22023');
    const agendas = await rpc(db, null, 'senate_public_agendas');
    assert.deepEqual(agendas.meetings.map((m) => m.id), [meeting.id]);
    const published = await rpc(db, null, 'senate_public_agenda', meeting.id);
    assert.equal(published.agendaItems[0].item_type, 'Second Reading / Vote');
    assert.equal(published.agendaItems[0].bill.document_url, publicCopy);
    for (const privateField of ['created_by_user_id','notes_to_reviewers','PRIVATE','private/','version','committee_yes_count']) assert.ok(!JSON.stringify(published).includes(privateField));
  });
  await test('append-only audit and status records resist mutation and deactivating an invited account takes effect immediately', async () => {
    await rejects(() => db.exec('delete from senate.audit_logs'), '42501');
    await rejects(() => db.exec('delete from senate.bill_status_events'), '42501');
    await db.query('update senate.users set is_active=false where id=$1', [id.proTempore]);
    await rejects(() => rpc(db, id.proTempore, 'senate_context'), '42501');
    await db.query('update senate.users set is_active=true where id=$1', [id.proTempore]);
  });
  await test('logical export restores into a fresh migrated PostgreSQL engine with identical records, revisions, public output, permissions and audit chain', async () => {
    const data = await exportApplicationData(db);
    const restored = await createTestDatabase({ seed: false });
    try {
      await restoreApplicationData(restored, data);
      assert.deepEqual(await exportApplicationData(restored), data);
      assert.deepEqual(await rpc(restored, null, 'senate_public_bills'), await rpc(db, null, 'senate_public_bills'));
      assert.deepEqual(await rpc(restored, id.chair, 'senate_bill', bill.id), await rpc(db, id.chair, 'senate_bill', bill.id));
      await rejects(() => asActor(restored, id.author, 'select * from senate.bills'), '42501');
      await rejects(() => command(restored, id.chair, 'accept', bill.id, { expectedVersion: 1, publicDocumentSha256: 'a'.repeat(64), publicDocumentUrl: publicCopy }), '40001');
    } finally { await restored.close(); }
  });
  await test('development seed is separately stored and requires explicit disposable-database opt-in', async () => {
    const fresh = await createTestDatabase({ seed: false });
    try {
      await rejects(() => fresh.exec(awaitableSeed), 'P0001');
    } finally { await fresh.close(); }
  });
  console.log(`PostgreSQL workflow: ${checks} checks passed. Engine: PGlite. Hosted Auth/PostgREST, multi-connection lock contention, pg_dump and document-byte restores require the pilot rehearsal.`);
} finally { await db.close(); }

// Reading is harmless; import does not execute a development fixture in any DB.
