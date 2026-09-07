// Actual Express HTTP routes + the production SQL migration in PGlite.
// Identity issuance is explicitly simulated by the local review fixture;
// this does not claim hosted Supabase Auth/PostgREST verification.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { createReviewServer } from './fixtures/pilot-review-server.js';
import { fixtureIds as id, profileId } from './test-postgres-helpers.js';

const previousEnvironment = process.env.NODE_ENV;
process.env.NODE_ENV = 'test';
const { app, db } = await createReviewServer();
const server = app.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = `http://127.0.0.1:${server.address().port}`;
const tokens = {};
const cookies = {};
let checks = 0;
let bill;
let firstMeeting;
let secondMeeting;

async function request(method, path, role, body) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(role ? (cookies[role] ? { Cookie: cookies[role], "X-Senate-Request": "1" } : { Authorization: `Bearer ${tokens[role] || role}` }) : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return { status: response.status, data: await response.json(), headers: response.headers };
}
async function expectStatus(method, path, role, body, status = 200) {
  const result = await request(method, path, role, body);
  assert.equal(result.status, status, `${method} ${path}: ${JSON.stringify(result.data)}`);
  return result.data;
}
async function test(name, fn) {
  await fn();
  checks++;
  console.log(`PASS ${name}`);
}
async function transition(role, action, input = {}, status = 200) {
  const result = await expectStatus('POST', `/api/bills/${bill.id}/${action}`, role, { expectedVersion: bill.version, ...input }, status);
  if (status === 200) bill = result.bill;
  return result;
}
const draft = {
  requestId: randomUUID(), title: 'HTTP integration accessibility review', billType: 'Resolution',
  authorSenatorProfileIds: [profileId(id.author)], sponsorSenatorProfileId: profileId(id.sponsor),
  documentUrl: 'https://documents.example.invalid/private/http-draft',
  plainEnglishSummary: 'Review undergraduate accessibility across campus.',
  submissionMethod: 'Online platform', citationsConfirmed: true, numberedLinesConfirmed: true,
  undergraduateScopeConfirmed: true, notesToReviewers: 'PRIVATE HTTP NOTE',
};
const publicCopy = { publicDocumentUrl: 'https://documents.example.invalid/public/http-accepted.pdf', publicDocumentSha256: 'c'.repeat(64) };
const finalReport = {
  recommendation: 'Do Not Pass', considerationSummary: 'Committee considered the proposal.',
  rationale: 'Committee recommends Senate discussion of alternatives.', amendmentsSummary: '',
  committeeYesCount: 1, committeeNoCount: 3, committeeAbstainCount: 0,
  isUnanimous: false, majorityReport: 'Written majority rationale.', minorityReport: 'Written minority rationale.',
};

try {
  await test('HTTP authentication rejects forged sessions, returns server roles, and closes prototype voting routes', async () => {
    await expectStatus('GET', '/api/me', null, undefined, 401);
    await expectStatus('GET', '/api/bills', id.chair, undefined, 401);
    for (const role of ['author', 'sponsor', 'chair', 'proTempore', 'committeeChair', 'admin', 'unconfirmedCommittee']) {
      const login = await request('POST', '/api/auth/login', null, { email: `${role}@example.invalid`, password: 'local-review-only' });
      assert.equal(login.status,200);
      cookies[role] = login.headers.getSetCookie().map(c=>c.split(";")[0]).join("; ");
    }
    const context = await expectStatus('GET', '/api/me', 'author');
    assert.equal(context.user.role, 'Senator');
    assert.equal(context.senatorProfile.id, profileId(id.author));
    await expectStatus('POST', '/api/vote-sessions/test/open', null, {}, 410);
    await expectStatus('GET', '/api/public/vote-sessions/test/closed', null, undefined, 410);
  });
  await test('HTTP onboarding and Admin correction use real membership IDs, reasons, and optimistic versions', async () => {
    const { membership } = await expectStatus('POST', '/api/me/committee', 'unconfirmedCommittee', { committeeId: id.committee });
    assert.equal(membership.committee_role, 'Member');
    await expectStatus('POST', '/api/me/committee', 'unconfirmedCommittee', { committeeId: id.otherCommittee }, 409);
    const correction = { senatorProfileId: profileId(id.unconfirmedCommittee), committeeId: id.otherCommittee, expectedVersion: membership.version, reason: 'Verified against official committee roster.' };
    await expectStatus('PATCH', `/api/admin/committee-memberships/${membership.id}`, 'author', correction, 403);
    await expectStatus('PATCH', `/api/admin/committee-memberships/${randomUUID()}`, 'admin', correction, 400);
    const corrected = await expectStatus('PATCH', `/api/admin/committee-memberships/${membership.id}`, 'admin', correction);
    assert.equal(corrected.membership.version, 2);
    assert.equal(corrected.membership.committee_id, id.otherCommittee);
  });
  await test('HTTP draft intake persists a private unnumbered bill and duplicate request IDs return conflict without extra audit', async () => {
    const result = await expectStatus('POST', '/api/bills', 'author', draft, 201);
    bill = result.bill;
    assert.equal(bill.bill_number, null);
    assert.equal(bill.assigned_committee_id, null);
    assert.equal(result.revisions.length, 1);
    const before = (await db.query('select count(*)::integer as count from senate.audit_logs')).rows[0].count;
    await expectStatus('POST', '/api/bills', 'author', draft, 409);
    assert.equal((await db.query('select count(*)::integer as count from senate.audit_logs')).rows[0].count, before);
    await expectStatus('GET', `/api/public/bills/${bill.id}`, null, undefined, 404);
    await expectStatus('GET', `/api/bills/${bill.id}`, 'committeeChair', undefined, 404);
    assert.equal((await expectStatus('GET', '/api/bills', 'committeeChair')).bills.length, 0);
    assert.equal((await expectStatus('GET', `/api/bills/${bill.id}`, 'sponsor')).bill.id, bill.id);
  });
  await test('HTTP filing and Chair return enforce authority despite forged actor fields and stale commands', async () => {
    await transition('author', 'file', { actorUserId: id.proTempore, role: 'Pro Tempore' }, 403);
    const beforeFile = bill.version;
    const filed = await transition('proTempore', 'file');
    assert.equal(bill.status, 'Under Chair Review');
    assert.ok(filed.timeline.some((event) => event.to_status === 'Filed by Pro Tempore'));
    await transition('proTempore', 'file', { expectedVersion: beforeFile }, 409);
    await transition('proTempore', 'accept-first-reading', { ...publicCopy, actorUserId: id.chair, role: 'Chair of Senate' }, 403);
    await transition('chair', 'reject', {}, 400);
    await transition('chair', 'reject', { reason: 'PRIVATE HTTP RETURN' });
    assert.equal(bill.status, 'Rejected for Revision');
    assert.equal((await expectStatus('GET', '/api/public/bills')).bills.length, 0);
  });
  await test('HTTP resubmission preserves history and Chair acceptance publishes only a separate public copy and its hash', async () => {
    const revision = { ...draft, documentUrl: 'https://documents.example.invalid/private/http-revision-two', changeSummary: 'Addressed Chair request.' };
    await transition('sponsor', 'resubmit', revision, 403);
    const revised = await transition('author', 'resubmit', revision);
    assert.equal(revised.revisions.length, 2);
    await transition('proTempore', 'file');
    await transition('chair', 'accept-first-reading', { publicDocumentUrl: publicCopy.publicDocumentUrl }, 400);
    await transition('chair', 'accept-first-reading', publicCopy);
    assert.equal(bill.bill_number, 'ASG-2026-2027-001');
    const publicResult = await expectStatus('GET', `/api/public/bills/${bill.id}`);
    assert.equal(publicResult.bill.document_url, publicCopy.publicDocumentUrl);
    assert.equal(publicResult.bill.document_sha256, publicCopy.publicDocumentSha256);
    assert.equal(publicResult.acceptedRevision.revision_number, 2);
    const ordinaryResult = await expectStatus('GET', `/api/bills/${bill.id}`, 'committeeChair');
    assert.equal(ordinaryResult.revisions.length, 1);
    for (const text of [JSON.stringify(publicResult), JSON.stringify(ordinaryResult)]) {
      for (const privateText of ['PRIVATE HTTP', 'private/http', 'notes_to_reviewers']) assert.ok(!text.includes(privateText));
    }
  });
  await test('HTTP meeting and First Reading routes require Chair, complete without report, and refer only afterward', async () => {
    const meetingInput = { title: 'HTTP first meeting', meetingDate: '2099-10-01T23:00:00Z', location: 'Development meeting room' };
    await expectStatus('POST', '/api/meetings', 'proTempore', meetingInput, 403);
    firstMeeting = (await expectStatus('POST', '/api/meetings', 'chair', meetingInput, 201)).meeting;
    secondMeeting = (await expectStatus('POST', '/api/meetings', 'chair', { ...meetingInput, title: 'HTTP second meeting', meetingDate: '2099-10-08T23:00:00Z' }, 201)).meeting;
    await expectStatus('GET', `/api/public/meetings/${firstMeeting.id}/agenda`, null, undefined, 404);
    await transition('chair', 'refer-committee', { committeeId: id.committee }, 400);
    await transition('chair', 'schedule-first-reading', { meetingId: firstMeeting.id });
    const completed = await transition('chair', 'complete-first-reading');
    assert.equal(completed.reports.length, 0);
    assert.equal(bill.status, 'First Reading Completed');
    await transition('chair', 'refer-committee', { committeeId: id.committee });
    assert.equal(bill.status, 'Committee Report Pending');
  });
  await test('HTTP assigned-chair report route persists Hold without satisfying Second Reading and validates minority reports', async () => {
    await transition('author', 'committee-report', finalReport, 403);
    const hold = { ...finalReport, recommendation: 'Hold', holdReason: 'Consultation needed.', holdRequiredAction: 'Obtain undergraduate feedback.', reportAgainByMeetingId: secondMeeting.id };
    const result = await transition('committeeChair', 'committee-report', hold);
    assert.equal(bill.status, 'Committee Report Pending');
    assert.equal(bill.committee_report_id, null);
    await transition('chair', 'schedule-second-reading-vote', { meetingId: secondMeeting.id, committeeReportId: result.reports[0].id, motionText: 'Adopt the resolution.' }, 400);
    await transition('committeeChair', 'committee-report', { ...finalReport, minorityReport: '' }, 400);
    const delivered = await transition('committeeChair', 'committee-report', finalReport);
    assert.equal(delivered.reports.length, 2);
    assert.equal(bill.status, 'Committee Report Submitted');
  });
  await test('HTTP final-report scheduling creates only Pending preparation and published agendas return public allowlisted fields', async () => {
    await transition('chair', 'schedule-second-reading-vote', { meetingId: secondMeeting.id, committeeReportId: bill.committee_report_id, motionText: 'Adopt the accepted resolution.' });
    assert.equal(bill.status, 'Scheduled for Second Reading / Vote');
    const context = await expectStatus('GET', '/api/me', 'chair');
    assert.equal(context.pendingVoteSessions.length, 1);
    assert.equal(context.pendingVoteSessions[0].status, 'Pending');
    secondMeeting = context.meetings.find((meeting) => meeting.id === secondMeeting.id);
    assert.equal((await expectStatus('GET', '/api/public/meetings')).meetings.length, 0);
    await expectStatus('POST', `/api/meetings/${secondMeeting.id}/publish-agenda`, 'chair', { publicationType: 'official', expectedVersion: secondMeeting.version });
    const publicAgenda = await expectStatus('GET', `/api/public/meetings/${secondMeeting.id}/agenda`);
    assert.equal(publicAgenda.agendaItems[0].bill.document_url, publicCopy.publicDocumentUrl);
    assert.equal(publicAgenda.agendaItems[0].item_type, 'Second Reading / Vote');
    const text = JSON.stringify(publicAgenda);
    for (const privateText of ['PRIVATE', 'private/', 'created_by_user_id', 'committee_yes_count', 'pendingVoteSessions']) assert.ok(!text.includes(privateText));
    assert.equal((await expectStatus('GET', '/api/public/meetings')).meetings[0].id, secondMeeting.id);
  });
  await test('HTTP sessions lose portal access immediately after server-side deactivation and logout invalidates fixture identity', async () => {
    await db.query('update senate.users set is_active=false where id=$1', [id.author]);
    await expectStatus('GET', '/api/me', 'author', undefined, 403);
    await expectStatus('GET', `/api/bills/${bill.id}`, 'author', undefined, 403);
    await expectStatus('POST', '/api/auth/logout', 'sponsor', {});
    await expectStatus('GET', '/api/me', 'sponsor', undefined, 401);
    const { rows } = await db.query("select action_type from senate.audit_logs where entity_type='Bill' and entity_id=$1", [bill.id]);
    for (const action of ['submit', 'file', 'reject', 'resubmit', 'accept', 'schedule-first-reading', 'complete-first-reading', 'refer-committee', 'committee-report', 'schedule-second-reading']) assert.ok(rows.some((row) => row.action_type === `bill.${action}`));
  });
  console.log(`Pilot HTTP + PostgreSQL integration: ${checks} checks passed. Local simulated identity; no remote Supabase connection.`);
} finally {
  await new Promise((resolve) => server.close(resolve));
  await db.close();
  if (previousEnvironment === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = previousEnvironment;
}
