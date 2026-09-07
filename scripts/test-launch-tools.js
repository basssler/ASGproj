import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRoster, provisionRoster } from './provision-roster.js';
import { renderVoting } from '../components/pilot/voting.js';
import { createTestDatabase, asActor } from './test-postgres-helpers.js';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile, chmod } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prepareReadingCopy } from './prepare-reading-copy.js';
const row=(email,role,votingEligible=false)=>({email,role,votingEligible,firstName:'Fixture',lastName:'Person',constituency:'Test constituency',committeeId:null});
const fixture=()=>({projectRef:'ktdiekjatftzyzeseqzq',term:'2026-2027',maintainerEmail:'admin@uark.edu',users:[row('admin@uark.edu','Admin'),row('chair@uark.edu','Chair of Senate'),row('protempore@uark.edu','Pro Tempore',true),row('senator@uark.edu','Senator',true)]});
test('roster dry run needs no credentials and performs no network work',async()=>{
 const result=await provisionRoster(fixture(),{fetchImpl:()=>{throw new Error('Unexpected network');}});assert.equal(result.applied,false);assert.equal(result.ordinaryRoll,2);
});
test('roster rejects duplicate people, unapproved roles, wrong project and missing officers',()=>{
 for(const change of [r=>r.users.push(r.users[0]),r=>r.users[3].role='Owner',r=>r.projectRef='wrong',r=>r.users.splice(1,1),r=>r.users[0].votingEligible=true,r=>r.users[3].email='not@uark.edu.invalid']) {const r=fixture();change(r);assert.throws(()=>validateRoster(r));}
});
test('public vote rendering has no controls or review totals; certified history is visible',()=>{
 const v={id:'session',version:1,status:'Open',title:'<script>',motion:'Motion',submittedCount:2,quorumRequired:3,publications:[],review:{yes:999,no:0,result:'Private'},reviewRollCall:[{name:'PRIVATE NAME',choice:'Yes'}]};
 const html=renderVoting({sessions:[v]},null);assert.doesNotMatch(html,/data-command=|999|PRIVATE NAME|<script>/);assert.match(html,/&lt;script&gt;/);
 v.status='Closed';v.publishedRevision=1;v.publications=[{revision:1,publishedAt:new Date().toISOString(),record:{yes:3,no:0,abstain:0,present:0,result:'Passed',rollCall:[{name:'Published senator',choice:'Yes'}]}}];assert.match(renderVoting({sessions:[v]},null),/Published senator/);
});
test('provisioning commits real SQL roster/audit rows but unconfirmed invitations have no app access',async()=>{
 const db=await createTestDatabase({seed:false}),directory=await mkdtemp(join(tmpdir(),'senate-provision-test-'));
 try {
  const roster=fixture();roster.users[3].committeeId='20000000-0000-4000-8000-000000000001';
  const result=await provisionRoster(roster,{
   apply:true,databaseUrl:'postgresql://postgres:fixture@db.ktdiekjatftzyzeseqzq.supabase.co/postgres',adminKey:'sb_secret_fixture-only',origin:'https://example.invalid',output:join(directory,'invitations.json'),
   createDatabase:()=>({connect:async()=>{},end:async()=>{},query:async(sql,params)=>{const result=await db.query(sql,params);return {...result,rowCount:result.rows.length||result.affectedRows};}}),
   fetchImpl:async(_url,options)=>{assert.equal(options.headers.apikey,'sb_secret_fixture-only');assert.equal(options.headers.Authorization,undefined);const body=JSON.parse(options.body),id=randomUUID();await db.query('insert into auth.users(id,email) values($1,$2)',[id,body.email]);return new Response(JSON.stringify({user:{id},action_link:'https://ktdiekjatftzyzeseqzq.supabase.co/auth/v1/verify?token=synthetic'}));},
  }).catch(error=>{throw error.cause||error;});
  assert.equal(result.applied,true);
  assert.equal((await db.query('select count(*)::integer as n from senate.audit_logs')).rows[0].n,4);
  const user=(await db.query("select p.user_id,p.assigned_committee_id from senate.senator_profiles p join auth.users a on a.id=p.user_id where a.email='senator@uark.edu'")).rows[0];
  assert.equal(user.assigned_committee_id,roster.users[3].committeeId);
  await assert.rejects(asActor(db,user.user_id,'select public.senate_context()'),e=>e.code==='42501');
  assert.equal((await db.query('select count(*)::integer as n from senate.committee_memberships')).rows[0].n,0);
  const output=JSON.parse(await readFile(join(directory,'invitations.json'),'utf8'));assert.equal(output.links.length,4);assert.match(output.status,/Roster committed/);
 }finally{await db.close();await rm(directory,{recursive:true,force:true});}
});
test('a reading copy preserves bytes/checksum and refuses to overwrite an archived version',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'senate-document-test-'));
 const source=join(directory,'source.pdf'),target=join(directory,'reading-v1.pdf');
 try{
  await writeFile(source,'%PDF-1.7\nSynthetic checksum fixture.');
  const manifest=await prepareReadingCopy(source,target);assert.match(manifest.sha256,/^[a-f0-9]{64}$/);assert.deepEqual(await readFile(source),await readFile(target));
  await assert.rejects(prepareReadingCopy(source,target),e=>e.code==='EEXIST');
 }finally{await chmod(target,0o600).catch(()=>{});await rm(directory,{recursive:true,force:true});}
});
