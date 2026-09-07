import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';

export const fixtureIds = Object.freeze({
  author: '10000000-0000-4000-8000-000000000001',
  sponsor: '10000000-0000-4000-8000-000000000002',
  chair: '10000000-0000-4000-8000-000000000003',
  proTempore: '10000000-0000-4000-8000-000000000004',
  committeeChair: '10000000-0000-4000-8000-000000000005',
  admin: '10000000-0000-4000-8000-000000000006',
  inactive: '10000000-0000-4000-8000-000000000007',
  unconfirmedCommittee: '10000000-0000-4000-8000-000000000008',
  committee: '20000000-0000-4000-8000-000000000001',
  otherCommittee: '20000000-0000-4000-8000-000000000002',
});
export const profileId = (id) => id.replace(/^10000000/, '30000000');

// Supabase owns this schema in production. The local stub models identity only;
// it does not test hosted JWT signatures, Auth email delivery, or PostgREST.
export const localAuthSchema = `
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (
 id uuid primary key, email text, email_confirmed_at timestamptz,
 is_anonymous boolean not null default false, banned_until timestamptz
);
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid;
$$;
create function auth.jwt() returns jsonb language sql stable as $$
 select jsonb_build_object('session_id',auth.uid());
$$;
create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id));
create function auth.fixture_session() returns trigger language plpgsql as $$
begin insert into auth.sessions values(new.id,new.id); return new; end;
$$;
create trigger fixture_session after insert on auth.users for each row execute function auth.fixture_session();
grant usage on schema auth to anon,authenticated;
grant execute on function auth.uid() to anon,authenticated;
`;

export async function createTestDatabase({ seed = true, usePostgres = false } = {}) {
  const db = usePostgres ? await (await import('./postgres-test-adapter.js')).createDisposablePostgresDatabase() : new PGlite();
  try {
    await db.exec(localAuthSchema);
    const migrations = new URL('../supabase/migrations/', import.meta.url);
    for (const file of (await readdir(migrations)).filter(f=>f.endsWith('.sql')).sort()) await db.exec(await readFile(new URL(file, migrations), 'utf8'));
    if (seed) {
      const seedSql = await readFile(new URL('../supabase/seed/development.sql', import.meta.url), 'utf8');
      await db.exec(seedSql.replace(/^begin;/m, "begin; set local senate.allow_development_seed='true';"));
    }
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}

export async function asActor(db, actor, sql, params = [], role = 'authenticated') {
  if (!['authenticated', 'anon'].includes(role)) throw new Error('Invalid test database role');
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor || '']);
    await tx.exec(`set local role ${role}`);
    return tx.query(sql, params);
  });
}

export async function command(db, actor, action, billId = null, input = {}) {
  const result = await asActor(db, actor, 'select public.senate_command($1,$2::uuid,$3::jsonb) as result', [action, billId, JSON.stringify(input)]);
  return result.rows[0].result;
}

export async function rpc(db, actor, name, billId) {
  if (!['senate_context','senate_bills','senate_bill','senate_public_bills','senate_public_bill','senate_public_agendas','senate_public_agenda','senate_votes','senate_public_votes','senate_readiness'].includes(name)) throw new Error('Invalid test RPC');
  const result = await asActor(db, actor, `select public.${name}(${billId ? '$1::uuid' : ''}) as result`, billId ? [billId] : [], actor ? 'authenticated' : 'anon');
  return result.rows[0].result;
}

// Logical application-data rehearsal; deliberately separate from a hosted
// pg_dump/Auth/Storage restore. The fresh target runs the exact migration first.
export const restoreTables = [
  'auth.users', 'senate.users', 'senate.senator_profiles', 'senate.committees',
  'senate.settings', 'senate.committee_memberships', 'senate.meetings',
  'senate.bill_number_counters', 'senate.bills', 'senate.bill_authors',
  'senate.bill_revisions', 'senate.committee_reports', 'senate.agenda_items',
  'senate.vote_sessions', 'senate.bill_status_events', 'senate.audit_logs',
  'senate.meeting_attendance', 'senate.vote_roster', 'senate.vote_records', 'senate.vote_record_history', 'senate.public_vote_records', 'senate.vote_requests',
];
export async function exportApplicationData(db) {
  const data = {};
  for (const table of restoreTables) {
    const { rows } = await db.query(`select to_jsonb(t) as record from ${table} t`);
    data[table] = rows.map(({ record }) => record).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }
  return data;
}
export async function restoreApplicationData(db, data) {
  await db.transaction(async (tx) => {
    for (const table of restoreTables) {
      for (const row of data[table]) {
        if (table === 'senate.committees') {
          await tx.query('update senate.committees set chair_senator_profile_id=$1::uuid,is_active=$2,meeting_time=$3,description=$4,name=$5 where id=$6::uuid', [row.chair_senator_profile_id, row.is_active, row.meeting_time, row.description, row.name, row.id]);
        } else if (table === 'senate.settings') {
          await tx.query('update senate.settings set current_session=$1 where singleton', [row.current_session]);
        } else {
          await tx.query(`insert into ${table} select * from jsonb_populate_record(null::${table},$1::jsonb)`, [JSON.stringify(row)]);
        }
      }
    }
  });
}
