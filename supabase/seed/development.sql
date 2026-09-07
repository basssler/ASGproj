-- SYNTHETIC DEVELOPMENT FIXTURES ONLY. Not part of production migrations.
-- Creates no passwords and sends no invitations. These identities cannot sign in.
-- Explicit opt-in required: SET senate.allow_development_seed = 'true';
-- Never run against a pilot/operational project or mix with real records.
begin;
do $$ begin
 if current_setting('senate.allow_development_seed',true) is distinct from 'true' then
  raise exception 'Development fixture import requires explicit senate.allow_development_seed=true in a disposable local database.';
 end if;
end $$;
insert into auth.users(id,email,email_confirmed_at,is_anonymous) values
 ('10000000-0000-4000-8000-000000000001','senator.one@example.invalid',now(),false),
 ('10000000-0000-4000-8000-000000000002','senator.sponsor@example.invalid',now(),false),
 ('10000000-0000-4000-8000-000000000003','chair.senate@example.invalid',now(),false),
 ('10000000-0000-4000-8000-000000000004','pro.tempore@example.invalid',now(),false),
 ('10000000-0000-4000-8000-000000000005','chair.committee@example.invalid',now(),false),
 ('10000000-0000-4000-8000-000000000006','admin@example.invalid',now(),false),
 ('10000000-0000-4000-8000-000000000007','inactive@example.invalid',now(),false),
 ('10000000-0000-4000-8000-000000000008','unconfirmed.committee@example.invalid',now(),false);
insert into senate.users(id,display_name,role,is_active) values
 ('10000000-0000-4000-8000-000000000001','DEMO Senator One','Senator',true),
 ('10000000-0000-4000-8000-000000000002','DEMO Senator Sponsor','Senator',true),
 ('10000000-0000-4000-8000-000000000003','DEMO Senate Chair','Chair of Senate',true),
 ('10000000-0000-4000-8000-000000000004','DEMO Pro Tempore','Pro Tempore',true),
 ('10000000-0000-4000-8000-000000000005','DEMO Committee Chair','Committee Chair',true),
 ('10000000-0000-4000-8000-000000000006','DEMO Admin','Admin',true),
 ('10000000-0000-4000-8000-000000000007','DEMO Inactive Senator','Senator',false),
 ('10000000-0000-4000-8000-000000000008','DEMO Unconfirmed Committee','Senator',true);
insert into senate.senator_profiles(id,user_id,first_name,last_name,constituency,term,active_status,voting_eligible)
select ('30000000-0000-4000-8000-'||right(id::text,12))::uuid,id,'DEMO',display_name,'Development constituency','2026-2027',case when is_active then 'active' else 'inactive' end,true
from senate.users where id::text like '10000000-%' and role<>'Admin';
update senate.committees set chair_senator_profile_id='30000000-0000-4000-8000-000000000005' where id='20000000-0000-4000-8000-000000000001';
insert into senate.committee_memberships(senator_profile_id,committee_id,committee_role,confirmation_status)
select id,'20000000-0000-4000-8000-000000000001',case when id='30000000-0000-4000-8000-000000000005' then 'Chair' else 'Member' end,'confirmed'
from senate.senator_profiles where id::text like '30000000-%' and active_status='active' and id<>'30000000-0000-4000-8000-000000000008';
commit;
