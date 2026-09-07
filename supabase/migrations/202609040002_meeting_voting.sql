-- First-meeting roll call. No secret ballots or special-threshold motions.
begin;
-- Supabase JWTs can outlive sign-out. Require the token's live Auth session
-- for every internal RPC, in addition to the roster/verified-email checks.
create or replace function senate.active_actor() returns senate.users language plpgsql stable security definer set search_path='' as $$
declare actor senate.users; session_id uuid;
begin
 session_id:=nullif(auth.jwt()->>'session_id','')::uuid;
 if session_id is null or not exists(select 1 from auth.sessions s where s.id=session_id and s.user_id=auth.uid()) then
  raise exception using errcode='PT401',message='This sign-in session ended. Sign in again.';
 end if;
 select u.* into actor from senate.users u join auth.users a on a.id=u.id
 where u.id=auth.uid() and u.is_active and a.email_confirmed_at is not null and not coalesce(a.is_anonymous,false) and (a.banned_until is null or a.banned_until<=now());
 if actor.id is null then raise exception using errcode='42501',message='An active invited portal account is required.'; end if;
 if actor.role<>'Admin' and not exists(select 1 from senate.senator_profiles p cross join senate.settings s where p.user_id=actor.id and p.active_status='active' and p.term=s.current_session) then
  raise exception using errcode='42501',message='A current active Senator profile is required.';
 end if;
 return actor;
end;
$$;
alter table senate.senator_profiles add column assigned_committee_id uuid references senate.committees(id);
create function senate.confirm_known_assignment() returns trigger language plpgsql security definer set search_path='' as $$
declare assigned uuid;
begin
 select assigned_committee_id into assigned from senate.senator_profiles where id=new.senator_profile_id for update;
 if new.confirmation_status='confirmed' and assigned is not null and assigned<>new.committee_id then raise exception using errcode='PT400',message='Confirm your recorded assigned committee. Ask Admin to correct a different assignment.'; end if;
 update senate.senator_profiles set assigned_committee_id=new.committee_id where id=new.senator_profile_id;
 return new;
end;
$$;
create trigger confirm_known_assignment before insert or update on senate.committee_memberships for each row execute function senate.confirm_known_assignment();
alter table senate.vote_sessions drop constraint vote_sessions_status_check;
alter table senate.vote_sessions add constraint vote_sessions_status_check check(status in ('Pending','Open','Closing','Closed'));
alter table senate.vote_sessions
 add column version integer not null default 1,
 add column opened_at timestamptz,
 add column closed_at timestamptz,
 add column timer_seconds integer not null default 120 check(timer_seconds between 0 and 3600),
 add column roll_count integer,
 add column quorum_required integer,
 add column attendance_count integer,
 add column result_revision integer not null default 0,
 add column published_revision integer not null default 0;
create unique index one_active_vote on senate.vote_sessions ((true)) where status in ('Open','Closing');
create table senate.meeting_attendance (
 meeting_id uuid primary key references senate.meetings(id),
 present_profile_ids uuid[] not null,
 version integer not null default 1,
 recorded_by uuid not null references senate.users(id),
 recorded_at timestamptz not null default now()
);
create table senate.vote_roster (
 session_id uuid not null references senate.vote_sessions(id),
 profile_id uuid not null references senate.senator_profiles(id),
 user_id uuid not null references senate.users(id),
 display_name text not null, constituency text not null, committee text not null,
 is_chair boolean not null, present_at_open boolean not null,
 primary key(session_id,profile_id), unique(session_id,user_id)
);
create table senate.vote_records (
 session_id uuid not null, profile_id uuid not null,
 choice text not null check(choice in ('Yes','No','Abstain','Present')),
 version integer not null default 1,
 submitted_at timestamptz not null default clock_timestamp(),
 primary key(session_id,profile_id),
 foreign key(session_id,profile_id) references senate.vote_roster(session_id,profile_id)
);
create table senate.vote_record_history (
 id uuid primary key default gen_random_uuid(), session_id uuid not null,
 profile_id uuid not null, actor_id uuid not null references senate.users(id),
 old_choice text, new_choice text not null, reason text not null,
 recorded_at timestamptz not null default clock_timestamp(),
 foreign key(session_id,profile_id) references senate.vote_roster(session_id,profile_id)
);
create table senate.public_vote_records (
 session_id uuid not null references senate.vote_sessions(id), revision integer not null,
 payload jsonb not null, certified_by uuid not null references senate.users(id),
 published_at timestamptz not null default clock_timestamp(), primary key(session_id,revision)
);
create table senate.vote_requests (
 actor_id uuid not null references senate.users(id), request_id uuid not null,
 input jsonb not null, primary key(actor_id,request_id)
);
create trigger immutable_vote_roster before update or delete on senate.vote_roster for each row execute function senate.immutable_record();
create trigger immutable_ballot_history before update or delete on senate.vote_record_history for each row execute function senate.immutable_record();
create trigger immutable_public_vote before update or delete on senate.public_vote_records for each row execute function senate.immutable_record();
create trigger immutable_vote_request before update or delete on senate.vote_requests for each row execute function senate.immutable_record();

create function senate.vote_result(p_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 with counts as (
 select count(*) filter(where b.choice='Yes')::integer y,
 count(*) filter(where b.choice='No')::integer n,
 count(*) filter(where b.choice='Abstain')::integer a,
 count(*) filter(where b.choice='Present')::integer p,
 count(*) filter(where not r.is_chair)::integer participating
 from senate.vote_records b join senate.vote_roster r using(session_id,profile_id) where b.session_id=p_id
 ) select jsonb_build_object('yes',y,'no',n,'abstain',a,'present',p,
 'quorumMet',participating>=v.quorum_required,
 'result',case when participating<v.quorum_required then 'Quorum Not Met' when y>n then 'Passed' else 'Failed' end)
 from counts cross join senate.vote_sessions v where v.id=p_id;
$$;
create function senate.vote_projection(p_id uuid,p_user uuid default null,p_role text default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v senate.vote_sessions; result jsonb; own senate.vote_records; chair_row senate.vote_roster; totals jsonb;
begin
 select * into v from senate.vote_sessions where id=p_id;
 if v.id is null then raise exception using errcode='PT404',message='Vote session not found.'; end if;
 result:=jsonb_build_object('id',v.id,'bill_id',v.bill_id,'meeting_id',v.meeting_id,'motion',v.motion_text,
 'title',(select title from senate.bills where id=v.bill_id),'status',v.status,'version',v.version,
 'openedAt',v.opened_at,'closedAt',v.closed_at,'timerSeconds',v.timer_seconds,
 'rollCount',v.roll_count,'quorumRequired',v.quorum_required,'attendanceCount',v.attendance_count,
 'submittedCount',(select count(*) from senate.vote_records b join senate.vote_roster r using(session_id,profile_id) where b.session_id=p_id and not r.is_chair),
 'resultRevision',v.result_revision,'publishedRevision',v.published_revision,
 'publications',coalesce((select jsonb_agg(jsonb_build_object('revision',r.revision,'publishedAt',r.published_at,'record',r.payload) order by r.revision desc) from senate.public_vote_records r where r.session_id=p_id),'[]'::jsonb));
 if p_user is not null then
  select b.* into own from senate.vote_records b join senate.vote_roster r using(session_id,profile_id) where b.session_id=p_id and r.user_id=p_user;
  result:=result||jsonb_build_object('myBallot',case when own.profile_id is null then null else jsonb_build_object('choice',own.choice,'version',own.version,'savedAt',own.submitted_at) end,
   'canVote',v.status='Open' and exists(select 1 from senate.vote_roster r join senate.senator_profiles p on p.id=r.profile_id where r.session_id=p_id and r.user_id=p_user and not r.is_chair and p.voting_eligible));
  if v.status='Closing' and p_role='Chair of Senate' then
   select * into chair_row from senate.vote_roster where session_id=p_id and user_id=p_user and is_chair;
   totals:=senate.vote_result(p_id);
   result:=result||jsonb_build_object('chairChoices',case when chair_row.profile_id is null or own.profile_id is not null or not (totals->>'quorumMet')::boolean then '[]'::jsonb
    when (totals->>'yes')::integer=(totals->>'no')::integer then '["Yes","No"]'::jsonb
    when (totals->>'yes')::integer=(totals->>'no')::integer+1 then '["No"]'::jsonb
    when (totals->>'no')::integer=(totals->>'yes')::integer+1 then '["Yes"]'::jsonb else '[]'::jsonb end);
  end if;
  if v.status='Closed' and p_role in ('Chair of Senate','Pro Tempore','Admin') then
   result:=result||jsonb_build_object('review',senate.vote_result(p_id),'reviewRollCall',(
    select jsonb_agg(jsonb_build_object('profileId',r.profile_id,'name',r.display_name,'constituency',r.constituency,'committee',r.committee,'choice',coalesce(b.choice,'No ballot submitted'),'version',coalesce(b.version,0)) order by r.display_name)
    from senate.vote_roster r left join senate.vote_records b using(session_id,profile_id) where r.session_id=p_id));
  end if;
 end if;
 return result;
end;
$$;
create function public.senate_votes(p_id uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor senate.users;
begin
 actor:=senate.active_actor();
 if p_id is not null then return senate.vote_projection(p_id,actor.id,actor.role); end if;
 return jsonb_build_object('sessions',coalesce((select jsonb_agg(senate.vote_projection(v.id,actor.id,actor.role) order by v.created_at desc) from senate.vote_sessions v),'[]'::jsonb),
 'attendance',case when actor.role in ('Chair of Senate','Pro Tempore') then coalesce((select jsonb_agg(to_jsonb(a)) from senate.meeting_attendance a),'[]'::jsonb) else '[]'::jsonb end);
end;
$$;
create function public.senate_public_votes(p_id uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if p_id is not null then
  if not exists(select 1 from senate.vote_sessions where id=p_id and status<>'Pending') then raise exception using errcode='PT404',message='Public vote not found.'; end if;
  return senate.vote_projection(p_id);
 end if;
 return jsonb_build_object('sessions',coalesce((select jsonb_agg(senate.vote_projection(v.id) order by v.created_at desc) from senate.vote_sessions v where v.status<>'Pending'),'[]'::jsonb));
end;
$$;

create function public.senate_vote_command(p_action text,p_id uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor senate.users; v senate.vote_sessions; roster senate.vote_roster; ballot senate.vote_records;
 attendance senate.meeting_attendance; req uuid; fingerprint jsonb; old_input jsonb;
 ids uuid[]; totals jsonb; choice text; reason text; next_status senate.bill_status; prior_status senate.bill_status; public_payload jsonb;
begin
 actor:=senate.active_actor();
 req:=(p_input->>'requestId')::uuid;
 if req is null then raise exception using errcode='PT400',message='A request ID is required.'; end if;
 fingerprint:=jsonb_build_object('action',p_action,'id',p_id,'input',p_input);
 -- One short transaction mutex gives all commands a consistent lock order,
 -- including cross-session opening and attendance changes. No network work inside it.
 perform 1 from senate.settings where singleton for update;
 select input into old_input from senate.vote_requests where actor_id=actor.id and request_id=req;
 if found then
  if old_input<>fingerprint then raise exception using errcode='PT409',message='Request ID was already used for a different action.'; end if;
  return jsonb_build_object('ok',true,'replayed',true);
 end if;
 if p_action='attendance' then
  if actor.role not in ('Chair of Senate','Pro Tempore') then raise exception using errcode='42501',message='Only meeting officers record attendance.'; end if;
  if not exists(select 1 from senate.meetings where id=p_id and status='Scheduled') then raise exception using errcode='PT400',message='A scheduled meeting is required.'; end if;
  if exists(select 1 from senate.vote_sessions where status in ('Open','Closing')) then raise exception using errcode='PT409',message='Finish the active vote before changing attendance.'; end if;
  if jsonb_typeof(p_input->'presentProfileIds') is distinct from 'array' then raise exception using errcode='PT400',message='Record the present senators.'; end if;
  select coalesce(array_agg(distinct value::uuid),'{}'::uuid[]) into ids from jsonb_array_elements_text(p_input->'presentProfileIds');
  if exists(select 1 from unnest(ids) i where not exists(select 1 from senate.senator_profiles p join senate.users u on u.id=p.user_id cross join senate.settings s where p.id=i and p.term=s.current_session and p.active_status='active' and p.voting_eligible and u.is_active and u.role not in ('Chair of Senate','Admin'))) then raise exception using errcode='PT400',message='Attendance must use the current official voting roll.'; end if;
  select * into attendance from senate.meeting_attendance where meeting_id=p_id;
  if coalesce(attendance.version,0) is distinct from (p_input->>'expectedVersion')::integer then raise exception using errcode='PT409',message='Attendance changed. Reload.'; end if;
  insert into senate.meeting_attendance(meeting_id,present_profile_ids,recorded_by) values(p_id,ids,actor.id)
   on conflict(meeting_id) do update set present_profile_ids=excluded.present_profile_ids,recorded_by=excluded.recorded_by,recorded_at=now(),version=senate.meeting_attendance.version+1;
  insert into senate.audit_logs(actor_user_id,action_type,entity_type,entity_id,old_value,new_value,reason) values(actor.id,'meeting.attendance','Meeting',p_id,to_jsonb(attendance),to_jsonb(ids),'Officer recorded roll call.');
 else
  select * into v from senate.vote_sessions where id=p_id for update;
  if v.id is null then raise exception using errcode='PT404',message='Vote session not found.'; end if;
  if p_action not in ('ballot','chair-ballot') and v.version is distinct from (p_input->>'expectedVersion')::integer then raise exception using errcode='PT409',message='Vote state changed. Reload before continuing.'; end if;
  if p_action='open' then
   if actor.role not in ('Chair of Senate','Pro Tempore') then raise exception using errcode='42501',message='Only meeting officers may open votes.'; end if;
   if v.status<>'Pending' or exists(select 1 from senate.vote_sessions where status in ('Open','Closing')) then raise exception using errcode='PT409',message='Only one pending vote may be opened at a time.'; end if;
   if not exists(select 1 from senate.bills b join senate.committee_reports r on r.id=v.committee_report_id join senate.meetings m on m.id=v.meeting_id where b.id=v.bill_id and b.status='Scheduled for Second Reading / Vote' and b.bill_type in ('Bill','Resolution') and b.accepted_revision_id=v.bill_revision_id and b.committee_report_id=r.id and r.recommendation in ('Pass','Pass with Amendments','Do Not Pass') and m.status='Scheduled') then raise exception using errcode='PT400',message='Ordinary legislation, exact reading copy, final report, and scheduled meeting are required.'; end if;
   select * into attendance from senate.meeting_attendance where meeting_id=v.meeting_id;
   if attendance.meeting_id is null then raise exception using errcode='PT400',message='Record meeting attendance first.'; end if;
   insert into senate.vote_roster(session_id,profile_id,user_id,display_name,constituency,committee,is_chair,present_at_open)
    select v.id,p.id,u.id,u.display_name,p.constituency,coalesce(c.name,'Not confirmed'),u.role='Chair of Senate',p.id=any(attendance.present_profile_ids)
    from senate.senator_profiles p join senate.users u on u.id=p.user_id cross join senate.settings s
    left join senate.committee_memberships m on m.senator_profile_id=p.id left join senate.committees c on c.id=m.committee_id
    where p.term=s.current_session and p.active_status='active' and u.is_active and u.role<>'Admin' and (p.voting_eligible or u.role='Chair of Senate');
   select count(*) filter(where not is_chair),count(*) filter(where not is_chair and present_at_open) into v.roll_count,v.attendance_count from senate.vote_roster where session_id=v.id;
   v.quorum_required:=floor(v.roll_count/2.0)::integer+1;
   if v.attendance_count<v.quorum_required then raise exception using errcode='PT400',message='Recorded attendance does not meet quorum.'; end if;
   update senate.vote_sessions set status='Open',opened_at=clock_timestamp(),roll_count=v.roll_count,attendance_count=v.attendance_count,quorum_required=v.quorum_required,timer_seconds=coalesce((p_input->>'timerSeconds')::integer,120),version=version+1 where id=v.id;
   next_status:='Live Vote Open';
  elsif p_action in ('ballot','chair-ballot','correct') then
   choice:=p_input->>'choice'; reason:=btrim(coalesce(p_input->>'reason',''));
   if choice is null or choice not in ('Yes','No','Abstain','Present') then raise exception using errcode='PT400',message='Select a valid vote choice.'; end if;
   if p_action='correct' then
    if actor.role<>'Admin' or v.status<>'Closed' then raise exception using errcode='42501',message='Only Admin may correct a closed record.'; end if;
    if length(reason)<1 or length(reason)>2000 then raise exception using errcode='PT400',message='A correction reason is required.'; end if;
    select * into roster from senate.vote_roster where session_id=v.id and profile_id=(p_input->>'profileId')::uuid;
   else
    select * into roster from senate.vote_roster where session_id=v.id and user_id=actor.id;
    if not exists(select 1 from senate.senator_profiles p where p.id=roster.profile_id and (p.voting_eligible or (p_action='chair-ballot' and actor.role='Chair of Senate'))) then raise exception using errcode='42501',message='Current voting eligibility is required.'; end if;
   end if;
   if roster.profile_id is null then raise exception using errcode='42501',message='You are not eligible for this vote.'; end if;
   select * into ballot from senate.vote_records where session_id=v.id and profile_id=roster.profile_id;
   if coalesce(ballot.version,0) is distinct from (p_input->>'expectedBallotVersion')::integer then raise exception using errcode='PT409',message='Ballot changed. Reload to see the saved choice.'; end if;
   if p_action='ballot' and (v.status<>'Open' or roster.is_chair) then raise exception using errcode='PT409',message='Ordinary voting is closed or this ballot is restricted.'; end if;
   if p_action='chair-ballot' then
    if actor.role<>'Chair of Senate' or not roster.is_chair or v.status<>'Closing' or ballot.profile_id is not null or reason='' or choice not in ('Yes','No') then raise exception using errcode='42501',message='A single audited Chair tie ballot is required.'; end if;
    totals:=senate.vote_result(v.id);
    if not (totals->>'quorumMet')::boolean or not ((totals->>'yes')::integer=(totals->>'no')::integer or ((totals->>'yes')::integer+case when choice='Yes' then 1 else 0 end=(totals->>'no')::integer+case when choice='No' then 1 else 0 end)) then raise exception using errcode='PT400',message='The Chair ballot must cause or break a tie.'; end if;
   end if;
   if p_action='correct' and ballot.profile_id is null then raise exception using errcode='PT400',message='Corrections may change an existing ballot, not create a late ballot.'; end if;
   insert into senate.vote_records(session_id,profile_id,choice) values(v.id,roster.profile_id,choice)
    on conflict(session_id,profile_id) do update set choice=excluded.choice,version=senate.vote_records.version+1,submitted_at=clock_timestamp();
   insert into senate.vote_record_history(session_id,profile_id,actor_id,old_choice,new_choice,reason) values(v.id,roster.profile_id,actor.id,ballot.choice,choice,case when p_action='ballot' then 'Senator submitted own ballot.' else reason end);
   if p_action in ('chair-ballot','correct') then update senate.vote_sessions set version=version+1,result_revision=result_revision+case when p_action='correct' then 1 else 0 end where id=v.id; end if;
   if p_action='correct' then next_status:='Vote Closed'; end if;
  elsif p_action='begin-close' then
   if actor.role not in ('Chair of Senate','Pro Tempore') then raise exception using errcode='42501',message='Only meeting officers may close votes.'; end if;
   if v.status<>'Open' then raise exception using errcode='PT409',message='Vote is not open.'; end if;
   update senate.vote_sessions set status='Closing',version=version+1 where id=v.id;
  elsif p_action='close' then
   if actor.role not in ('Chair of Senate','Pro Tempore') then raise exception using errcode='42501',message='Only meeting officers may close votes.'; end if;
   if v.status<>'Closing' or length(btrim(coalesce(p_input->>'reason','')))=0 then raise exception using errcode='PT400',message='Lock ordinary ballots and record the Chair decision or waiver before final close.'; end if;
   update senate.vote_sessions set status='Closed',closed_at=clock_timestamp(),result_revision=1,version=version+1 where id=v.id;
   next_status:='Vote Closed';
  elsif p_action='publish' then
   if actor.role<>'Chair of Senate' then raise exception using errcode='42501',message='Only the Chair may certify and publish.'; end if;
   if v.status<>'Closed' or v.published_revision=v.result_revision then raise exception using errcode='PT409',message='Only an unpublished closed revision may be certified.'; end if;
   totals:=senate.vote_result(v.id);
   public_payload:=totals||jsonb_build_object('rollCall',(select jsonb_agg(jsonb_build_object('name',r.display_name,'constituency',r.constituency,'committee',r.committee,'choice',coalesce(b.choice,'No ballot submitted')) order by r.display_name) from senate.vote_roster r left join senate.vote_records b using(session_id,profile_id) where r.session_id=v.id),'closedAt',v.closed_at,'quorumRequired',v.quorum_required,'certifiedBy',actor.display_name);
   insert into senate.public_vote_records(session_id,revision,payload,certified_by) values(v.id,v.result_revision,public_payload,actor.id);
   update senate.vote_sessions set published_revision=result_revision,version=version+1 where id=v.id;
   next_status:=case totals->>'result' when 'Passed' then 'Passed'::senate.bill_status when 'Failed' then 'Failed'::senate.bill_status else 'Other Final Result'::senate.bill_status end;
  else raise exception using errcode='PT400',message='Unknown voting action.';
  end if;
  if next_status is not null then
   select status into prior_status from senate.bills where id=v.bill_id for update;
   perform senate.record_bill_event(v.bill_id,prior_status,next_status,actor.id,'Vote action: '||p_action);
   if p_action='publish' then
    perform senate.record_bill_event(v.bill_id,next_status,'Public Record Published',actor.id,'Chair certified and published vote revision.'); next_status:='Public Record Published';
   end if;
   update senate.bills set status=next_status,version=version+1,updated_at=now() where id=v.bill_id;
  end if;
  -- Ballot choices remain in private history; generic audit does not expose them.
  insert into senate.audit_logs(actor_user_id,action_type,entity_type,entity_id,old_value,new_value,reason) values(actor.id,'vote.'||p_action,'VoteSession',v.id,jsonb_build_object('status',v.status,'version',v.version),jsonb_build_object('requestId',req),coalesce(nullif(btrim(p_input->>'reason'),''),'Recorded voting action.'));
 end if;
 insert into senate.vote_requests values(actor.id,req,fingerprint);
 return jsonb_build_object('ok',true);
end;
$$;

-- Readiness checks the release, not merely whether Express is running.
create function public.senate_readiness() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('ok',true,'schemaVersion','202609040002','databaseVerified',true) from senate.settings where singleton;
$$;
do $$ declare t text; begin
 foreach t in array array['meeting_attendance','vote_roster','vote_records','vote_record_history','public_vote_records','vote_requests'] loop
  execute format('alter table senate.%I enable row level security',t);
  execute format('revoke all on senate.%I from public,anon,authenticated',t);
 end loop;
end $$;
revoke all on all functions in schema senate from public,anon,authenticated;
revoke all on function public.senate_votes(uuid),public.senate_public_votes(uuid),public.senate_vote_command(text,uuid,jsonb),public.senate_readiness() from public,anon,authenticated;
grant execute on function public.senate_votes(uuid),public.senate_vote_command(text,uuid,jsonb) to authenticated;
grant execute on function public.senate_public_votes(uuid),public.senate_readiness() to anon,authenticated;
commit;
