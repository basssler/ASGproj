-- Pre-voting pilot. Apply as the database owner through the Supabase CLI.
-- The senate schema must NOT be added to PostgREST's exposed schemas.
begin;

create schema senate;
revoke all on schema senate from public, anon, authenticated;
alter default privileges in schema senate revoke all on tables from public, anon, authenticated;
alter default privileges in schema senate revoke all on sequences from public, anon, authenticated;
alter default privileges in schema senate revoke execute on functions from public, anon, authenticated;

create type senate.bill_status as enum (
  'Draft Submitted', 'Filed by Pro Tempore', 'Under Chair Review', 'Rejected for Revision',
  'Resubmitted', 'Accepted for First Reading', 'Scheduled for First Reading',
  'First Reading Completed', 'Referred to Committee', 'Committee Report Pending',
  'Committee Report Submitted', 'Scheduled for Second Reading / Vote', 'Live Vote Open',
  'Vote Closed', 'Passed', 'Failed', 'Other Final Result', 'Public Record Published'
);
create table senate.settings (
  singleton boolean primary key default true check (singleton),
  current_session text not null check (length(current_session) between 1 and 40)
);
insert into senate.settings values (true, '2026-2027');

create table senate.users (
  id uuid primary key references auth.users(id),
  display_name text not null check (length(btrim(display_name)) between 1 and 160),
  role text not null check (role in ('Senator','Committee Chair','Chair of Senate','Pro Tempore','Admin')),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table senate.senator_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references senate.users(id),
  first_name text not null,
  last_name text not null,
  constituency text not null,
  term text not null,
  active_status text not null default 'inactive' check (active_status in ('active','inactive')),
  voting_eligible boolean not null default false,
  profile_confirmed_at timestamptz,
  created_at timestamptz not null default now()
);
create table senate.committees (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null,
  chair_senator_profile_id uuid references senate.senator_profiles(id),
  is_active boolean not null default true,
  meeting_time text not null default 'As scheduled'
);
-- Standing committees are reference data; no people, meetings, or bills are seeded here.
insert into senate.committees (id,name,description) values
 ('20000000-0000-4000-8000-000000000001','Academics Committee','Academic policy and student success.'),
 ('20000000-0000-4000-8000-000000000002','Appropriations Committee','Financial matters within Senate authority.'),
 ('20000000-0000-4000-8000-000000000003','Campus Life Committee','Student life, belonging, safety, and well-being.'),
 ('20000000-0000-4000-8000-000000000004','Ethics Committee','Internal elections, ethics, and governing responsibilities.'),
 ('20000000-0000-4000-8000-000000000005','Infrastructure Committee','Facilities, accessibility, parking, transit, and sustainability.'),
 ('20000000-0000-4000-8000-000000000006','Internal Affairs Committee','Governing documents and conflicts of authority.'),
 ('20000000-0000-4000-8000-000000000007','Programming Committee','Presentations, outreach, service, and collaboration.'),
 ('20000000-0000-4000-8000-000000000008','Research Committee','Research on issues affecting undergraduate students.');

create table senate.committee_memberships (
  id uuid primary key default gen_random_uuid(),
  senator_profile_id uuid not null unique references senate.senator_profiles(id),
  committee_id uuid not null references senate.committees(id),
  committee_role text not null default 'Member' check (committee_role in ('Member','Chair')),
  confirmation_status text not null check (confirmation_status in ('confirmed','corrected')),
  confirmed_at timestamptz not null default now(),
  corrected_by_user_id uuid references senate.users(id),
  correction_reason text,
  version integer not null default 1 check (version > 0)
);
create table senate.meetings (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 240),
  meeting_date timestamptz not null,
  location text not null check (length(btrim(location)) between 1 and 240),
  status text not null default 'Scheduled' check (status in ('Scheduled','Completed','Cancelled')),
  preliminary_agenda_published_at timestamptz,
  official_agenda_published_at timestamptz,
  created_by_user_id uuid not null references senate.users(id),
  created_at timestamptz not null default now(),
  version integer not null default 1 check (version > 0)
);
create table senate.bill_number_counters (
  session text primary key,
  last_number integer not null check (last_number > 0)
);
create table senate.bills (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null,
  submitted_by_user_id uuid not null references senate.users(id),
  session text not null,
  bill_number text,
  title text not null check (length(btrim(title)) between 1 and 240),
  bill_type text not null check (bill_type in ('Bill','Resolution','Amendment')),
  sponsor_senator_profile_id uuid not null references senate.senator_profiles(id),
  assigned_committee_id uuid references senate.committees(id),
  status senate.bill_status not null default 'Draft Submitted',
  current_revision_id uuid,
  accepted_revision_id uuid,
  accepted_document_url text check (accepted_document_url ~ '^https?://[^[:space:]/?#]+([/?#][^[:space:]]*)?$' and length(accepted_document_url) <= 2048),
  accepted_document_sha256 text check (accepted_document_sha256 ~ '^[0-9a-f]{64}$'),
  first_reading_meeting_id uuid references senate.meetings(id),
  second_reading_meeting_id uuid references senate.meetings(id),
  committee_report_id uuid,
  submission_method text not null check (submission_method in ('Online platform','Email to Chair Pro Tempore')),
  submitted_at timestamptz not null default now(),
  public_posted_at timestamptz,
  review_disposition text check (review_disposition in ('accepted','returned','deferred')),
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (submitted_by_user_id,request_id),
  unique (session,bill_number),
  check ((accepted_revision_id is null and accepted_document_url is null and accepted_document_sha256 is null and public_posted_at is null and bill_number is null)
    or (accepted_revision_id is not null and accepted_document_url is not null and accepted_document_sha256 is not null and public_posted_at is not null and bill_number is not null))
);
create table senate.bill_authors (
  bill_id uuid not null references senate.bills(id),
  senator_profile_id uuid not null references senate.senator_profiles(id),
  primary key (bill_id,senator_profile_id)
);
create table senate.bill_revisions (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references senate.bills(id),
  revision_number integer not null check (revision_number > 0),
  title text not null,
  document_url text not null check (document_url ~ '^https?://[^[:space:]/?#]+([/?#][^[:space:]]*)?$' and length(document_url) <= 2048),
  plain_english_summary text not null check (length(btrim(plain_english_summary)) between 1 and 20000),
  supporting_materials text not null default '',
  citations_confirmed boolean not null check (citations_confirmed),
  numbered_lines_confirmed boolean not null check (numbered_lines_confirmed),
  undergraduate_scope_confirmed boolean not null check (undergraduate_scope_confirmed),
  change_summary text not null,
  notes_to_reviewers text not null default '',
  created_by_user_id uuid not null references senate.users(id),
  created_at timestamptz not null default now(),
  unique (bill_id,revision_number),
  unique (bill_id,id)
);
alter table senate.bills add foreign key (id,current_revision_id) references senate.bill_revisions(bill_id,id) deferrable initially deferred;
alter table senate.bills add foreign key (id,accepted_revision_id) references senate.bill_revisions(bill_id,id) deferrable initially deferred;

create table senate.committee_reports (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references senate.bills(id),
  bill_revision_id uuid not null,
  committee_id uuid not null references senate.committees(id),
  recommendation text not null check (recommendation in ('Pass','Pass with Amendments','Do Not Pass','Hold')),
  consideration_summary text not null check (length(btrim(consideration_summary)) between 1 and 20000),
  rationale text not null check (length(btrim(rationale)) between 1 and 20000),
  amendments_summary text not null default '',
  committee_yes_count integer not null check (committee_yes_count >= 0),
  committee_no_count integer not null check (committee_no_count >= 0),
  committee_abstain_count integer not null check (committee_abstain_count >= 0),
  is_unanimous boolean not null,
  majority_report text not null check (length(btrim(majority_report)) between 1 and 20000),
  minority_report text not null default '',
  hold_reason text not null default '',
  hold_required_action text not null default '',
  report_again_by_meeting_id uuid references senate.meetings(id),
  submitted_by_user_id uuid not null references senate.users(id),
  submitted_at timestamptz not null default now(),
  status text not null default 'Submitted' check (status = 'Submitted'),
  unique (bill_id,id),
  foreign key (bill_id,bill_revision_id) references senate.bill_revisions(bill_id,id),
  check (is_unanimous or length(btrim(minority_report)) > 0),
  check (not is_unanimous or committee_yes_count = 0 or committee_no_count = 0),
  check (recommendation <> 'Pass with Amendments' or length(btrim(amendments_summary)) > 0),
  check (recommendation <> 'Hold' or
    (length(btrim(hold_reason)) > 0 and length(btrim(hold_required_action)) > 0 and report_again_by_meeting_id is not null))
);
create unique index one_final_report_per_bill on senate.committee_reports(bill_id) where recommendation <> 'Hold';
alter table senate.bills add foreign key (id,committee_report_id) references senate.committee_reports(bill_id,id) deferrable initially deferred;

create table senate.agenda_sections (
  name text primary key,
  order_index integer not null unique
);
insert into senate.agenda_sections values
 ('Call to Order',1),('Pledge of Allegiance',2),('Moment of Silence',3),('Roll Call',4),
 ('Approval of Minutes',5),('Officer Reports',6),('Special Reports and Presentations',7),
 ('Announcements',8),('Nominations, Elections, and Appointments',9),('Public Comment',10),
 ('Old Business',11),('New Business',12),('Adjournment',13);
create table senate.agenda_items (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references senate.meetings(id),
  bill_id uuid not null references senate.bills(id),
  bill_revision_id uuid not null,
  committee_report_id uuid,
  section text not null references senate.agenda_sections(name) check (section in ('Old Business','New Business')),
  item_type text not null check (item_type in ('First Reading','Committee Report','Second Reading / Vote')),
  motion_text text not null default '',
  order_index integer not null check (order_index > 0),
  created_by_user_id uuid not null references senate.users(id),
  created_at timestamptz not null default now(),
  foreign key (bill_id,bill_revision_id) references senate.bill_revisions(bill_id,id),
  foreign key (bill_id,committee_report_id) references senate.committee_reports(bill_id,id),
  unique (bill_id,item_type),
  unique (meeting_id,section,order_index)
);
-- A preparation shell only. No ballot table, totals, transport, open, close, or publication RPC exists.
create table senate.vote_sessions (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null unique references senate.bills(id),
  bill_revision_id uuid not null,
  committee_report_id uuid not null,
  meeting_id uuid not null references senate.meetings(id),
  agenda_item_id uuid not null unique references senate.agenda_items(id),
  motion_text text not null check (length(btrim(motion_text)) > 0),
  status text not null default 'Pending' check (status = 'Pending'),
  created_at timestamptz not null default now(),
  foreign key (bill_id,bill_revision_id) references senate.bill_revisions(bill_id,id),
  foreign key (bill_id,committee_report_id) references senate.committee_reports(bill_id,id)
);
create table senate.bill_status_events (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references senate.bills(id),
  revision_id uuid not null references senate.bill_revisions(id),
  from_status senate.bill_status,
  to_status senate.bill_status not null,
  actor_user_id uuid not null references senate.users(id),
  reason text not null,
  created_at timestamptz not null default clock_timestamp()
);
create table senate.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references senate.users(id),
  action_type text not null,
  entity_type text not null,
  entity_id uuid not null,
  old_value jsonb,
  new_value jsonb,
  reason text not null,
  created_at timestamptz not null default now()
);
create index bill_author_profile_idx on senate.bill_authors(senator_profile_id);
create index bill_status_idx on senate.bills(status);
create index bill_events_idx on senate.bill_status_events(bill_id,created_at);
create index report_bill_idx on senate.committee_reports(bill_id,submitted_at);
create index audit_entity_idx on senate.audit_logs(entity_type,entity_id,created_at);

create function senate.immutable_record() returns trigger language plpgsql set search_path = '' as $$
begin raise exception using errcode = '42501', message = 'Submitted revisions, reports, authors, status events, and audit records are immutable.'; end;
$$;
create trigger immutable_revision before update or delete on senate.bill_revisions for each row execute function senate.immutable_record();
create trigger immutable_report before update or delete on senate.committee_reports for each row execute function senate.immutable_record();
create trigger immutable_author before update or delete on senate.bill_authors for each row execute function senate.immutable_record();
create trigger immutable_event before update or delete on senate.bill_status_events for each row execute function senate.immutable_record();
create trigger immutable_audit before update or delete on senate.audit_logs for each row execute function senate.immutable_record();
create function senate.protect_accepted_copy() returns trigger language plpgsql set search_path = '' as $$
begin
 if old.accepted_revision_id is not null and (new.accepted_revision_id is distinct from old.accepted_revision_id or new.accepted_document_url is distinct from old.accepted_document_url or new.accepted_document_sha256 is distinct from old.accepted_document_sha256 or new.public_posted_at is distinct from old.public_posted_at or new.bill_number is distinct from old.bill_number) then
  raise exception using errcode='42501',message='The accepted public copy and assigned number are immutable.';
 end if;
 return new;
end;
$$;
create trigger immutable_accepted_copy before update on senate.bills for each row execute function senate.protect_accepted_copy();

create function senate.validate_authors() returns trigger language plpgsql set search_path = '' as $$
declare v_bill_id uuid; v_sponsor uuid;
begin
  if tg_table_name = 'bills' then v_bill_id := new.id; else v_bill_id := new.bill_id; end if;
  select sponsor_senator_profile_id into v_sponsor from senate.bills where id = v_bill_id;
  if not exists (select 1 from senate.bill_authors where bill_id = v_bill_id) or
     exists (select 1 from senate.bill_authors where bill_id = v_bill_id and senator_profile_id = v_sponsor) then
    raise exception using errcode = '23514', message = 'A bill requires an author and a distinct Senator sponsor.';
  end if;
  return null;
end;
$$;
create constraint trigger bill_author_required after insert or update on senate.bills deferrable initially deferred for each row execute function senate.validate_authors();
create constraint trigger bill_author_distinct after insert on senate.bill_authors deferrable initially deferred for each row execute function senate.validate_authors();

-- Auth claims identify the account only. All authority comes from owner-provisioned rows.
create function senate.active_actor() returns senate.users language plpgsql stable security definer set search_path = '' as $$
declare v_actor senate.users;
begin
  select u.* into v_actor from senate.users u join auth.users a on a.id=u.id
  where u.id = auth.uid() and u.is_active and a.email_confirmed_at is not null and not coalesce(a.is_anonymous,false) and (a.banned_until is null or a.banned_until<=now());
  if v_actor.id is null then raise exception using errcode = '42501', message = 'An active invited portal account is required.'; end if;
  if v_actor.role <> 'Admin' and not exists (
    select 1 from senate.senator_profiles p, senate.settings s
    where p.user_id = v_actor.id and p.active_status = 'active' and p.term = s.current_session
  ) then raise exception using errcode = '42501', message = 'A current active Senator profile is required.'; end if;
  return v_actor;
end;
$$;
create function senate.can_read_bill(p_bill senate.bills,p_actor senate.users) returns boolean language sql stable security definer set search_path = '' as $$
 select p_bill.accepted_revision_id is not null or p_actor.role in ('Chair of Senate','Pro Tempore','Admin') or exists (
   select 1 from senate.senator_profiles p where p.user_id = p_actor.id and
   (p.id = p_bill.sponsor_senator_profile_id or exists (select 1 from senate.bill_authors a where a.bill_id = p_bill.id and a.senator_profile_id = p.id))
 );
$$;
create function senate.can_read_private_draft(p_bill senate.bills,p_actor senate.users) returns boolean language sql stable security definer set search_path = '' as $$
 select p_actor.role in ('Chair of Senate','Pro Tempore','Admin') or exists (
   select 1 from senate.senator_profiles p where p.user_id=p_actor.id and
   (p.id=p_bill.sponsor_senator_profile_id or exists(select 1 from senate.bill_authors a where a.bill_id=p_bill.id and a.senator_profile_id=p.id))
 );
$$;
create function senate.bill_payload(p_bill senate.bills) returns jsonb language sql stable security definer set search_path = '' as $$
 select to_jsonb(p_bill) || jsonb_build_object('author_senator_profile_ids',coalesce((
   select jsonb_agg(a.senator_profile_id order by a.senator_profile_id) from senate.bill_authors a where a.bill_id = p_bill.id
 ),'[]'::jsonb));
$$;
create function senate.public_bill_payload(p_bill senate.bills) returns jsonb language sql stable security definer set search_path = '' as $$
 select jsonb_build_object(
  'id',p_bill.id,'bill_number',p_bill.bill_number,'session',p_bill.session,'title',r.title,
  'bill_type',p_bill.bill_type,'status',p_bill.status,'assigned_committee_id',p_bill.assigned_committee_id,
  'sponsor_name',concat_ws(' ',s.first_name,s.last_name),'public_posted_at',p_bill.public_posted_at,
  'plain_english_summary',r.plain_english_summary,'document_url',p_bill.accepted_document_url,'document_sha256',p_bill.accepted_document_sha256,
  'first_reading_meeting_id',p_bill.first_reading_meeting_id,'second_reading_meeting_id',p_bill.second_reading_meeting_id
 ) from senate.bill_revisions r join senate.senator_profiles s on s.id = p_bill.sponsor_senator_profile_id
 where r.id = p_bill.accepted_revision_id and r.bill_id = p_bill.id;
$$;

create function public.senate_context() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_actor senate.users; v_profile senate.senator_profiles;
begin
  v_actor := senate.active_actor();
  select * into v_profile from senate.senator_profiles where user_id = v_actor.id;
  return jsonb_build_object(
    'user',to_jsonb(v_actor),'senatorProfile',case when v_profile.id is null then null else to_jsonb(v_profile) end,
    'membership',(select to_jsonb(m) from senate.committee_memberships m where m.senator_profile_id = v_profile.id),
    'users',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'display_name',u.display_name,'role',u.role,
      'is_active',u.is_active,'senator_profile_id',p.id,'first_name',p.first_name,'last_name',p.last_name,
      'constituency',p.constituency,'voting_eligible',p.voting_eligible) order by u.display_name)
      from senate.users u join senate.senator_profiles p on p.user_id=u.id join senate.settings s on s.current_session=p.term
      where u.is_active and p.active_status='active'),'[]'::jsonb),
    'committees',coalesce((select jsonb_agg(to_jsonb(c) order by c.name) from senate.committees c where c.is_active),'[]'::jsonb),
    'meetings',coalesce((select jsonb_agg(to_jsonb(m) order by m.meeting_date) from senate.meetings m),'[]'::jsonb),
    'agendaItems',coalesce((select jsonb_agg(to_jsonb(a) order by a.meeting_id,s.order_index,a.order_index) from senate.agenda_items a join senate.agenda_sections s on s.name=a.section),'[]'::jsonb),
    'pendingVoteSessions',coalesce((select jsonb_agg(to_jsonb(v)) from senate.vote_sessions v),'[]'::jsonb),
    'memberships',case when v_actor.role='Admin' then coalesce((select jsonb_agg(to_jsonb(m)) from senate.committee_memberships m),'[]'::jsonb) else '[]'::jsonb end
  );
end;
$$;
create function public.senate_bills() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_actor senate.users;
begin
  v_actor := senate.active_actor();
  return jsonb_build_object('bills',coalesce((select jsonb_agg(senate.bill_payload(b) order by b.created_at desc) from senate.bills b where senate.can_read_bill(b,v_actor)),'[]'::jsonb));
end;
$$;
create function public.senate_bill(p_bill_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_actor senate.users; v_bill senate.bills; v_private boolean;
begin
  v_actor := senate.active_actor();
  select * into v_bill from senate.bills where id=p_bill_id;
  if v_bill.id is null or not senate.can_read_bill(v_bill,v_actor) then raise exception using errcode='P0002',message='Bill not found or unavailable.'; end if;
  v_private := senate.can_read_private_draft(v_bill,v_actor);
  return jsonb_build_object(
    'bill',senate.bill_payload(v_bill),
    'currentRevision',(select case when v_private then to_jsonb(r) else jsonb_build_object('id',r.id,'bill_id',r.bill_id,'revision_number',r.revision_number,'title',r.title,'document_url',v_bill.accepted_document_url,'plain_english_summary',r.plain_english_summary) end from senate.bill_revisions r where r.id=case when v_private then v_bill.current_revision_id else v_bill.accepted_revision_id end),
    'revisions',coalesce((select jsonb_agg(case when v_private then to_jsonb(r) else jsonb_build_object('id',r.id,'bill_id',r.bill_id,'revision_number',r.revision_number,'title',r.title,'document_url',v_bill.accepted_document_url,'plain_english_summary',r.plain_english_summary) end order by r.revision_number) from senate.bill_revisions r where r.bill_id=v_bill.id and (v_private or r.id=v_bill.accepted_revision_id)),'[]'::jsonb),
    'reports',coalesce((select jsonb_agg(to_jsonb(r) order by r.submitted_at) from senate.committee_reports r where r.bill_id=v_bill.id),'[]'::jsonb),
    'timeline',coalesce((select jsonb_agg(to_jsonb(e) order by e.created_at,e.id) from senate.bill_status_events e where e.bill_id=v_bill.id and (v_private or e.to_status in ('Accepted for First Reading','Scheduled for First Reading','First Reading Completed','Referred to Committee','Committee Report Pending','Committee Report Submitted','Scheduled for Second Reading / Vote'))),'[]'::jsonb),
    'authors',coalesce((select jsonb_agg(jsonb_build_object('senator_profile_id',p.id,'first_name',p.first_name,'last_name',p.last_name)) from senate.bill_authors a join senate.senator_profiles p on p.id=a.senator_profile_id where a.bill_id=v_bill.id),'[]'::jsonb)
  );
end;
$$;
create function public.senate_public_bills() returns jsonb language sql stable security definer set search_path = '' as $$
 select jsonb_build_object('bills',coalesce(jsonb_agg(senate.public_bill_payload(b) order by b.public_posted_at desc),'[]'::jsonb))
 from senate.bills b where b.accepted_revision_id is not null and b.public_posted_at is not null and b.status in
 ('Accepted for First Reading','Scheduled for First Reading','First Reading Completed','Referred to Committee','Committee Report Pending','Committee Report Submitted','Scheduled for Second Reading / Vote');
$$;
create function public.senate_public_bill(p_bill_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_bill senate.bills; v_payload jsonb;
begin
 select * into v_bill from senate.bills where id=p_bill_id and accepted_revision_id is not null and public_posted_at is not null and status in
 ('Accepted for First Reading','Scheduled for First Reading','First Reading Completed','Referred to Committee','Committee Report Pending','Committee Report Submitted','Scheduled for Second Reading / Vote');
 if v_bill.id is null then raise exception using errcode='P0002',message='Public bill not found.'; end if;
 v_payload := senate.public_bill_payload(v_bill);
 return jsonb_build_object('bill',v_payload,'acceptedRevision',(
   select jsonb_build_object('revision_number',r.revision_number,'title',r.title,'document_url',v_bill.accepted_document_url,'plain_english_summary',r.plain_english_summary)
   from senate.bill_revisions r where r.id=v_bill.accepted_revision_id),
   'authors',coalesce((select jsonb_agg(jsonb_build_object('first_name',p.first_name,'last_name',p.last_name)) from senate.bill_authors a join senate.senator_profiles p on p.id=a.senator_profile_id where a.bill_id=v_bill.id),'[]'::jsonb));
end;
$$;

create function senate.public_agenda_payload(p_meeting senate.meetings) returns jsonb language sql stable security definer set search_path = '' as $$
 select jsonb_build_object(
  'meeting',jsonb_build_object('id',p_meeting.id,'title',p_meeting.title,'meeting_date',p_meeting.meeting_date,
   'location',p_meeting.location,'status',p_meeting.status,'preliminary_agenda_published_at',p_meeting.preliminary_agenda_published_at,'official_agenda_published_at',p_meeting.official_agenda_published_at),
  'agendaItems',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'bill_id',a.bill_id,'section',a.section,
    'item_type',a.item_type,'motion_text',a.motion_text,'order_index',a.order_index,'bill',senate.public_bill_payload(b)) order by s.order_index,a.order_index)
    from senate.agenda_items a join senate.agenda_sections s on s.name=a.section join senate.bills b on b.id=a.bill_id
    where a.meeting_id=p_meeting.id and b.accepted_revision_id is not null and b.public_posted_at is not null and b.status in
    ('Accepted for First Reading','Scheduled for First Reading','First Reading Completed','Referred to Committee','Committee Report Pending','Committee Report Submitted','Scheduled for Second Reading / Vote')),'[]'::jsonb)
 );
$$;
create function public.senate_public_agendas() returns jsonb language sql stable security definer set search_path = '' as $$
 select jsonb_build_object('meetings',coalesce(jsonb_agg(senate.public_agenda_payload(m)->'meeting' order by m.meeting_date),'[]'::jsonb))
 from senate.meetings m where m.preliminary_agenda_published_at is not null or m.official_agenda_published_at is not null;
$$;
create function public.senate_public_agenda(p_meeting_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_meeting senate.meetings;
begin
 select * into v_meeting from senate.meetings where id=p_meeting_id and (preliminary_agenda_published_at is not null or official_agenda_published_at is not null);
 if v_meeting.id is null then raise exception using errcode='P0002',message='Published agenda not found.'; end if;
 return senate.public_agenda_payload(v_meeting);
end;
$$;

create function senate.record_bill_event(p_bill_id uuid,p_from senate.bill_status,p_to senate.bill_status,p_actor uuid,p_reason text) returns void language plpgsql security definer set search_path = '' as $$
begin
 insert into senate.bill_status_events(bill_id,revision_id,from_status,to_status,actor_user_id,reason)
 select b.id,b.current_revision_id,p_from,p_to,p_actor,p_reason from senate.bills b where b.id=p_bill_id;
end;
$$;

create function public.senate_command(p_action text,p_bill_id uuid default null,p_input jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 v_actor senate.users; v_profile senate.senator_profiles; v_bill senate.bills; v_before jsonb;
 v_meeting senate.meetings; v_membership senate.committee_memberships; v_report senate.committee_reports;
 v_revision_id uuid; v_agenda_id uuid; v_sponsor uuid; v_authors uuid[]; v_target_profile uuid;
 v_committee uuid; v_id uuid; v_number integer; v_next senate.bill_status; v_reason text;
 v_section text; v_session text; v_revision_number integer; v_kind text;
begin
 v_actor := senate.active_actor();
 if p_input is null or jsonb_typeof(p_input) <> 'object' then raise exception using errcode='22023',message='Command input must be an object.'; end if;
 -- Caller-supplied identity/role is always forbidden, including metadata-like aliases.
 if p_input ?| array['actorId','actorUserId','userId','role','isActive','votingEligible','acceptedRevisionId','status','billNumber'] then
  raise exception using errcode='22023',message='Identity, roles, eligibility, numbering, and status are server-controlled.';
 end if;
 select * into v_profile from senate.senator_profiles where user_id=v_actor.id;
 select current_session into v_session from senate.settings;
 v_reason := nullif(btrim(p_input->>'reason'),'');

 if p_action in ('confirm-committee','correct-membership') then
  v_committee := (p_input->>'committeeId')::uuid;
  if not exists(select 1 from senate.committees where id=v_committee and is_active) then raise exception using errcode='22023',message='An active assigned committee is required.'; end if;
  if p_action='correct-membership' then
   if v_actor.role<>'Admin' then raise exception using errcode='42501',message='Only Admin can correct committee membership.'; end if;
   if v_reason is null then raise exception using errcode='22023',message='A correction reason is required.'; end if;
   v_target_profile := (p_input->>'senatorProfileId')::uuid;
  else
   if v_profile.id is null then raise exception using errcode='42501',message='An active Senator profile is required.'; end if;
   v_target_profile := v_profile.id;
   v_reason := 'Senator confirmed the committee already assigned to them.';
  end if;
  -- A profile lock serializes first-time confirmation with corrections.
  perform 1 from senate.senator_profiles where id=v_target_profile for update;
  if not found then raise exception using errcode='22023',message='Senator profile not found.'; end if;
  select * into v_membership from senate.committee_memberships where senator_profile_id=v_target_profile for update;
  if p_action='correct-membership' and p_input ? 'membershipId' and (p_input->>'membershipId')::uuid is distinct from v_membership.id then raise exception using errcode='22023',message='Membership path does not match the selected Senator membership.'; end if;
  if v_membership.id is not null and p_action='confirm-committee' then raise exception using errcode='40001',message='Committee already confirmed. Ask an Admin for a correction.'; end if;
  if v_membership.id is not null and (p_input->>'expectedVersion')::integer is distinct from v_membership.version then raise exception using errcode='40001',message='Membership changed. Reload before correcting it.'; end if;
  v_before := case when v_membership.id is null then null else to_jsonb(v_membership) end;
  insert into senate.committee_memberships(senator_profile_id,committee_id,committee_role,confirmation_status,corrected_by_user_id,correction_reason)
  values(v_target_profile,v_committee,case when exists(select 1 from senate.committees where id=v_committee and chair_senator_profile_id=v_target_profile) then 'Chair' else 'Member' end,
   case when p_action='correct-membership' then 'corrected' else 'confirmed' end,case when p_action='correct-membership' then v_actor.id end,case when p_action='correct-membership' then v_reason end)
  on conflict(senator_profile_id) do update set committee_id=excluded.committee_id,committee_role=excluded.committee_role,confirmation_status=excluded.confirmation_status,corrected_by_user_id=excluded.corrected_by_user_id,correction_reason=excluded.correction_reason,version=senate.committee_memberships.version+1
  returning * into v_membership;
  update senate.senator_profiles set profile_confirmed_at=coalesce(profile_confirmed_at,now()) where id=v_target_profile;
  insert into senate.audit_logs(actor_user_id,action_type,entity_type,entity_id,old_value,new_value,reason)
  values(v_actor.id,p_action,'CommitteeMembership',v_membership.id,v_before,to_jsonb(v_membership),v_reason);
  return jsonb_build_object('membership',to_jsonb(v_membership));
 end if;

 if p_action in ('create-meeting','publish-agenda') then
  if v_actor.role<>'Chair of Senate' then raise exception using errcode='42501',message='Only the Chair of Senate can manage meetings and agendas.'; end if;
  if p_action='create-meeting' then
   if (p_input->>'meetingDate')::timestamptz <= now() then raise exception using errcode='22023',message='Select a future meeting date.'; end if;
   insert into senate.meetings(title,meeting_date,location,created_by_user_id)
   values(btrim(p_input->>'title'),(p_input->>'meetingDate')::timestamptz,btrim(p_input->>'location'),v_actor.id) returning * into v_meeting;
   v_reason := 'Chair created a Senate meeting.';
  else
   select * into v_meeting from senate.meetings where id=(p_input->>'meetingId')::uuid for update;
   if v_meeting.id is null then raise exception using errcode='P0002',message='Meeting not found.'; end if;
   if (p_input->>'expectedVersion')::integer is distinct from v_meeting.version then raise exception using errcode='40001',message='Meeting changed. Reload before publishing.'; end if;
   if v_meeting.status<>'Scheduled' then raise exception using errcode='22023',message='Only a scheduled meeting agenda can be published.'; end if;
   v_before := to_jsonb(v_meeting);
   if p_input->>'publicationType'='preliminary' and v_meeting.preliminary_agenda_published_at is null and v_meeting.official_agenda_published_at is null then
    update senate.meetings set preliminary_agenda_published_at=now(),version=version+1 where id=v_meeting.id returning * into v_meeting;
   elsif p_input->>'publicationType'='official' and v_meeting.official_agenda_published_at is null then
    if v_meeting.meeting_date < now()+interval '12 hours' then raise exception using errcode='22023',message='Official agenda must be published at least 12 hours before the meeting.'; end if;
    update senate.meetings set official_agenda_published_at=now(),version=version+1 where id=v_meeting.id returning * into v_meeting;
   else raise exception using errcode='22023',message='Agenda publication is invalid or already recorded.'; end if;
   v_reason := 'Chair published the '||(p_input->>'publicationType')||' agenda.';
  end if;
  insert into senate.audit_logs(actor_user_id,action_type,entity_type,entity_id,old_value,new_value,reason)
  values(v_actor.id,p_action,'Meeting',v_meeting.id,v_before,to_jsonb(v_meeting),v_reason);
  return jsonb_build_object('meeting',to_jsonb(v_meeting));
 end if;

 if p_action='submit' then
  if v_profile.id is null or not v_profile.voting_eligible or not exists(select 1 from senate.committee_memberships where senator_profile_id=v_profile.id) then
   raise exception using errcode='42501',message='Only current eligible Senators with a confirmed assigned committee may submit.';
  end if;
  v_sponsor := (p_input->>'sponsorSenatorProfileId')::uuid;
  select coalesce(array_agg(distinct value::uuid),array[v_profile.id]) into v_authors from jsonb_array_elements_text(coalesce(p_input->'authorSenatorProfileIds',jsonb_build_array(v_profile.id)));
  if not(v_profile.id=any(v_authors)) then raise exception using errcode='22023',message='The submitting Senator must be an author.'; end if;
  if v_sponsor=any(v_authors) or v_sponsor is null then raise exception using errcode='22023',message='Sponsor must be a different current Senator from every author.'; end if;
  if exists(select 1 from unnest(v_authors||array[v_sponsor]) a(id) where not exists(select 1 from senate.senator_profiles p join senate.users u on u.id=p.user_id where p.id=a.id and p.active_status='active' and p.term=v_session and p.voting_eligible and u.is_active)) then
   raise exception using errcode='22023',message='Authors and sponsor must be current active eligible Senators.';
  end if;
  insert into senate.bills(request_id,submitted_by_user_id,session,title,bill_type,sponsor_senator_profile_id,submission_method)
  values((p_input->>'requestId')::uuid,v_actor.id,v_session,btrim(p_input->>'title'),coalesce(p_input->>'billType','Bill'),v_sponsor,p_input->>'submissionMethod') returning * into v_bill;
  insert into senate.bill_authors(bill_id,senator_profile_id) select v_bill.id,unnest(v_authors);
  v_revision_number:=1;
  v_next:='Draft Submitted';
  v_reason:='Initial draft submitted by a Senator author.';
 elsif p_action in ('file','accept','reject','defer','resubmit','schedule-first-reading','complete-first-reading','refer-committee','committee-report','schedule-second-reading') then
  select * into v_bill from senate.bills where id=p_bill_id for update;
  if v_bill.id is null or not senate.can_read_bill(v_bill,v_actor) then raise exception using errcode='P0002',message='Bill not found or unavailable.'; end if;
  if (p_input->>'expectedVersion')::integer is distinct from v_bill.version then raise exception using errcode='40001',message='Bill changed. Reload before trying this action again.'; end if;
  v_before:=to_jsonb(v_bill);
  if p_action='file' then
   if v_actor.role<>'Pro Tempore' then raise exception using errcode='42501',message='Only the Pro Tempore may file bills.'; end if;
   if v_bill.status not in ('Draft Submitted','Resubmitted') then raise exception using errcode='22023',message='Only submitted drafts may be filed.'; end if;
   perform senate.record_bill_event(v_bill.id,v_bill.status,'Filed by Pro Tempore',v_actor.id,'Pro Tempore received and filed the submitted revision.');
   v_next:='Under Chair Review'; v_reason:='Filed bill routed to Chair of Senate review.';
  elsif p_action='resubmit' then
   if v_profile.id is null or not v_profile.voting_eligible or not exists(select 1 from senate.bill_authors where bill_id=v_bill.id and senator_profile_id=v_profile.id) then raise exception using errcode='42501',message='Only an active eligible Senator author may resubmit.'; end if;
   if v_bill.status<>'Rejected for Revision' then raise exception using errcode='22023',message='Only a returned draft may be resubmitted.'; end if;
   if nullif(btrim(p_input->>'changeSummary'),'') is null then raise exception using errcode='22023',message='A revision change summary is required.'; end if;
   select max(revision_number)+1 into v_revision_number from senate.bill_revisions where bill_id=v_bill.id;
   v_next:='Resubmitted'; v_reason:='Senator author resubmitted a revised draft.';
  elsif p_action='committee-report' then
   if v_profile.id is null or not exists(select 1 from senate.committees where id=v_bill.assigned_committee_id and chair_senator_profile_id=v_profile.id and is_active) then raise exception using errcode='42501',message='Only the assigned committee chair may deliver this report.'; end if;
   if v_bill.status<>'Committee Report Pending' then raise exception using errcode='22023',message='The bill must be awaiting a committee report.'; end if;
   if p_input->>'recommendation'='Hold' and not exists(select 1 from senate.meetings where id=(p_input->>'reportAgainByMeetingId')::uuid and status='Scheduled' and meeting_date>now()) then raise exception using errcode='22023',message='A Hold requires a future report-again-by Senate meeting.'; end if;
   insert into senate.committee_reports(bill_id,bill_revision_id,committee_id,recommendation,consideration_summary,rationale,amendments_summary,committee_yes_count,committee_no_count,committee_abstain_count,is_unanimous,majority_report,minority_report,hold_reason,hold_required_action,report_again_by_meeting_id,submitted_by_user_id)
   values(v_bill.id,v_bill.current_revision_id,v_bill.assigned_committee_id,p_input->>'recommendation',btrim(p_input->>'considerationSummary'),btrim(p_input->>'rationale'),coalesce(p_input->>'amendmentsSummary',''),(p_input->>'committeeYesCount')::integer,(p_input->>'committeeNoCount')::integer,(p_input->>'committeeAbstainCount')::integer,(p_input->>'isUnanimous')::boolean,btrim(p_input->>'majorityReport'),coalesce(p_input->>'minorityReport',''),coalesce(p_input->>'holdReason',''),coalesce(p_input->>'holdRequiredAction',''),nullif(p_input->>'reportAgainByMeetingId','')::uuid,v_actor.id) returning * into v_report;
   if v_report.recommendation='Hold' then v_next:='Committee Report Pending'; else
    v_next:='Committee Report Submitted'; update senate.bills set committee_report_id=v_report.id where id=v_bill.id;
   end if;
   v_reason:='Committee chair delivered recommendation: '||v_report.recommendation||'.';
  else
   if v_actor.role<>'Chair of Senate' then raise exception using errcode='42501',message='Only the Chair of Senate may perform this action.'; end if;
   if p_action in ('accept','reject','defer') then
    if v_bill.status<>'Under Chair Review' then raise exception using errcode='22023',message='The bill must be under Chair review.'; end if;
    if p_action='accept' then
     if nullif(btrim(p_input->>'publicDocumentUrl'),'') is null or btrim(p_input->>'publicDocumentUrl')=(select document_url from senate.bill_revisions where id=v_bill.current_revision_id) then
      raise exception using errcode='22023',message='Prepare a separate frozen public reading copy and provide its HTTP(S) URL.';
     end if;
     insert into senate.bill_number_counters(session,last_number) values(v_bill.session,1) on conflict(session) do update set last_number=senate.bill_number_counters.last_number+1 returning last_number into v_number;
     if coalesce(p_input->>'publicDocumentSha256','') !~ '^[0-9a-fA-F]{64}$' then raise exception using errcode='22023',message='The frozen public document SHA-256 must contain 64 hexadecimal characters.'; end if;
     update senate.bills set bill_number='ASG-'||session||'-'||lpad(v_number::text,greatest(3,length(v_number::text)),'0'),accepted_revision_id=current_revision_id,accepted_document_url=btrim(p_input->>'publicDocumentUrl'),accepted_document_sha256=lower(p_input->>'publicDocumentSha256'),public_posted_at=now(),review_disposition='accepted' where id=v_bill.id;
     v_next:='Accepted for First Reading'; v_reason:='Chair accepted and publicly posted the frozen reading copy.';
    else
     if v_reason is null then raise exception using errcode='22023',message='Return or deferral notes are required.'; end if;
     if p_action='reject' then v_next:='Rejected for Revision'; else v_next:='Under Chair Review'; end if;
     update senate.bills set review_disposition=case when p_action='reject' then 'returned' else 'deferred' end where id=v_bill.id;
    end if;
   elsif p_action in ('schedule-first-reading','schedule-second-reading') then
    if p_action='schedule-first-reading' and v_bill.status<>'Accepted for First Reading' then raise exception using errcode='22023',message='Only accepted legislation can be scheduled for First Reading.'; end if;
    if p_action='schedule-second-reading' then
     if v_bill.status<>'Committee Report Submitted' then raise exception using errcode='22023',message='An eligible final committee report is required before Second Reading.'; end if;
     select * into v_report from senate.committee_reports where id=(p_input->>'committeeReportId')::uuid and id=v_bill.committee_report_id and bill_id=v_bill.id and committee_id=v_bill.assigned_committee_id and bill_revision_id=v_bill.current_revision_id and recommendation<>'Hold';
     if v_report.id is null then raise exception using errcode='22023',message='Select the final delivered report for this bill and revision.'; end if;
     if nullif(btrim(p_input->>'motionText'),'') is null then raise exception using errcode='22023',message='Motion text is required.'; end if;
    end if;
    select * into v_meeting from senate.meetings where id=(p_input->>'meetingId')::uuid for update;
    if v_meeting.id is null or v_meeting.status<>'Scheduled' or v_meeting.meeting_date<=now() then raise exception using errcode='22023',message='Select an existing future scheduled Senate meeting.'; end if;
    if v_meeting.official_agenda_published_at is not null or v_meeting.preliminary_agenda_published_at is not null then raise exception using errcode='22023',message='Published agendas are locked. An authorized order-change workflow is required.'; end if;
    v_section:=coalesce(p_input->>'section','New Business');
    v_kind:=case when p_action='schedule-first-reading' then 'First Reading' else 'Second Reading / Vote' end;
    insert into senate.agenda_items(meeting_id,bill_id,bill_revision_id,committee_report_id,section,item_type,motion_text,order_index,created_by_user_id)
    select v_meeting.id,v_bill.id,v_bill.accepted_revision_id,v_report.id,v_section,v_kind,coalesce(p_input->>'motionText',''),coalesce(max(order_index),0)+1,v_actor.id from senate.agenda_items where meeting_id=v_meeting.id and section=v_section returning id into v_agenda_id;
    update senate.meetings set version=version+1 where id=v_meeting.id;
    if p_action='schedule-first-reading' then
     v_next:='Scheduled for First Reading'; update senate.bills set first_reading_meeting_id=v_meeting.id where id=v_bill.id;
    else
     v_next:='Scheduled for Second Reading / Vote'; update senate.bills set second_reading_meeting_id=v_meeting.id where id=v_bill.id;
     insert into senate.vote_sessions(bill_id,bill_revision_id,committee_report_id,meeting_id,agenda_item_id,motion_text)
     values(v_bill.id,v_bill.accepted_revision_id,v_report.id,v_meeting.id,v_agenda_id,btrim(p_input->>'motionText'));
    end if;
    v_reason:='Chair scheduled '||v_kind||' on the selected Senate agenda.';
   elsif p_action='complete-first-reading' then
    if v_bill.status<>'Scheduled for First Reading' or not exists(select 1 from senate.agenda_items where bill_id=v_bill.id and meeting_id=v_bill.first_reading_meeting_id and item_type='First Reading') then raise exception using errcode='22023',message='First Reading must be scheduled before completion.'; end if;
    v_next:='First Reading Completed'; v_reason:='Chair recorded completion of First Reading.';
   elsif p_action='refer-committee' then
    if v_bill.status<>'First Reading Completed' then raise exception using errcode='22023',message='Committee referral requires completed First Reading.'; end if;
    v_committee:=(p_input->>'committeeId')::uuid;
    if not exists(select 1 from senate.committees where id=v_committee and is_active) then raise exception using errcode='22023',message='Select an active standing committee.'; end if;
    update senate.bills set assigned_committee_id=v_committee where id=v_bill.id;
    perform senate.record_bill_event(v_bill.id,v_bill.status,'Referred to Committee',v_actor.id,'Chair referred legislation to a standing committee after First Reading.');
    v_next:='Committee Report Pending'; v_reason:='Referred legislation awaits the committee chair report.';
   end if;
  end if;
 else raise exception using errcode='22023',message='Unsupported pre-voting command. Voting and publication are disabled.';
 end if;

 if p_action in ('submit','resubmit') then
  insert into senate.bill_revisions(bill_id,revision_number,title,document_url,plain_english_summary,supporting_materials,citations_confirmed,numbered_lines_confirmed,undergraduate_scope_confirmed,change_summary,notes_to_reviewers,created_by_user_id)
  values(v_bill.id,v_revision_number,coalesce(nullif(btrim(p_input->>'title'),''),v_bill.title),btrim(p_input->>'documentUrl'),btrim(p_input->>'plainEnglishSummary'),coalesce(p_input->>'supportingMaterials',''),(p_input->>'citationsConfirmed')::boolean,(p_input->>'numberedLinesConfirmed')::boolean,(p_input->>'undergraduateScopeConfirmed')::boolean,case when p_action='submit' then 'Initial submission.' else btrim(p_input->>'changeSummary') end,coalesce(p_input->>'notesToReviewers',''),v_actor.id) returning id into v_revision_id;
  update senate.bills set current_revision_id=v_revision_id,title=coalesce(nullif(btrim(p_input->>'title'),''),title) where id=v_bill.id;
 end if;
 update senate.bills set status=v_next,version=case when p_action='submit' then version else version+1 end,updated_at=now() where id=v_bill.id;
 perform senate.record_bill_event(v_bill.id,case when p_action='submit' then null when p_action='file' then 'Filed by Pro Tempore'::senate.bill_status when p_action='refer-committee' then 'Referred to Committee'::senate.bill_status else v_bill.status end,v_next,v_actor.id,v_reason);
 select * into v_bill from senate.bills where id=v_bill.id;
 insert into senate.audit_logs(actor_user_id,action_type,entity_type,entity_id,old_value,new_value,reason)
 values(v_actor.id,'bill.'||p_action,'Bill',v_bill.id,v_before,to_jsonb(v_bill),v_reason);
 return public.senate_bill(v_bill.id);
end;
$$;

-- RLS protects against accidental table grants; RPCs run with a fixed search_path
-- and explicit actor/resource guards. No user-provided role claims or service key.
do $$ declare v_table record; begin
 for v_table in select tablename from pg_tables where schemaname='senate' loop
  execute format('alter table senate.%I enable row level security',v_table.tablename);
 end loop;
end $$;
revoke all on all tables in schema senate from public, anon, authenticated;
revoke all on all sequences in schema senate from public, anon, authenticated;
revoke all on all functions in schema senate from public, anon, authenticated;
revoke all on function public.senate_context(),public.senate_bills(),public.senate_bill(uuid),public.senate_command(text,uuid,jsonb),public.senate_public_bills(),public.senate_public_bill(uuid),public.senate_public_agendas(),public.senate_public_agenda(uuid) from public,anon,authenticated;
grant execute on function public.senate_context(),public.senate_bills(),public.senate_bill(uuid),public.senate_command(text,uuid,jsonb) to authenticated;
grant execute on function public.senate_public_bills(),public.senate_public_bill(uuid),public.senate_public_agendas(),public.senate_public_agenda(uuid) to anon,authenticated;

commit;
