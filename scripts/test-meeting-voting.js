import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createTestDatabase, fixtureIds as id, profileId, asActor, command, rpc, exportApplicationData, restoreApplicationData } from './test-postgres-helpers.js';

const db=await createTestDatabase();
let checks=0;
const test=async(name,fn)=>{await fn();checks++;console.log(`PASS ${name}`);};
const vote=async(actor,action,session,input={})=>(await asActor(db,actor,'select public.senate_vote_command($1,$2::uuid,$3::jsonb) as result',[action,session,JSON.stringify({requestId:randomUUID(),...input})])).rows[0].result;
const read=(actor,session)=>rpc(db,actor,actor?'senate_votes':'senate_public_votes',session);
const reject=(fn,code)=>assert.rejects(fn,e=>e.code===code);
let meeting,session;
async function prepare(title='Test ordinary resolution') {
 let bill=(await command(db,id.author,'submit',null,{requestId:randomUUID(),title,billType:'Resolution',sponsorSenatorProfileId:profileId(id.sponsor),documentUrl:'https://example.invalid/private.pdf',plainEnglishSummary:'Review campus accessibility.',submissionMethod:'Online platform',citationsConfirmed:true,numberedLinesConfirmed:true,undergraduateScopeConfirmed:true})).bill;
 const move=async(actor,action,input={})=>{bill=(await command(db,actor,action,bill.id,{expectedVersion:bill.version,...input})).bill;};
 await move(id.proTempore,'file');
 await move(id.chair,'accept',{publicDocumentUrl:`https://example.invalid/${bill.id}.pdf`,publicDocumentSha256:'a'.repeat(64)});
 await move(id.chair,'schedule-first-reading',{meetingId:meeting.id});
 await move(id.chair,'complete-first-reading');
 await move(id.chair,'refer-committee',{committeeId:id.committee});
 await move(id.committeeChair,'committee-report',{recommendation:'Pass',considerationSummary:'Reviewed.',rationale:'Supports students.',amendmentsSummary:'',committeeYesCount:3,committeeNoCount:0,committeeAbstainCount:0,isUnanimous:true,majorityReport:'Majority supports.',minorityReport:''});
 await move(id.chair,'schedule-second-reading',{meetingId:meeting.id,committeeReportId:bill.committee_report_id,motionText:`Adopt ${title}.`});
 return (await db.query('select id from senate.vote_sessions where bill_id=$1',[bill.id])).rows[0].id;
}
async function operator(actor,action,input={}) {const v=await read(actor,session);return vote(actor,action,session,{expectedVersion:v.version,...input});}
async function cast(actor,choice,input={}) {const v=await read(actor,session);return vote(actor,'ballot',session,{choice,expectedBallotVersion:v.myBallot?.version||0,...input});}
try {
 meeting=(await command(db,id.chair,'create-meeting',null,{title:'Meeting rehearsal',meetingDate:'2026-12-01T18:00:00-06:00',location:'Test chamber'})).meeting;
 session=await prepare();
 const roll=(await db.query("select p.id from senate.senator_profiles p join senate.users u on u.id=p.user_id where p.active_status='active' and p.voting_eligible and u.role not in ('Admin','Chair of Senate')")).rows.map(r=>r.id);
 await test('officer attendance and quorum are mandatory; unauthorized actions fail',async()=>{
  await reject(()=>operator(id.author,'open'),'42501');
  await reject(()=>operator(id.chair,'open'),'PT400');
  await reject(()=>vote(id.author,'attendance',meeting.id,{expectedVersion:0,presentProfileIds:roll}),'42501');
  await vote(id.proTempore,'attendance',meeting.id,{expectedVersion:0,presentProfileIds:[]});
  await reject(()=>operator(id.chair,'open'),'PT400');
  await vote(id.proTempore,'attendance',meeting.id,{expectedVersion:1,presentProfileIds:roll});
  await operator(id.proTempore,'open');
  const v=await read(id.author,session);assert.equal(v.rollCount,roll.length);assert.equal(v.quorumRequired,Math.floor(roll.length/2)+1);
 });
 await test('one active session and attendance freeze are database enforced',async()=>{
  const other=await prepare('Another pending bill');
  await reject(()=>vote(id.chair,'open',other,{expectedVersion:1}),'PT409');
  await reject(()=>vote(id.chair,'attendance',meeting.id,{expectedVersion:2,presentProfileIds:roll}),'PT409');
  await reject(()=>asActor(db,id.author,'select * from senate.vote_records'),'42501');
  await reject(()=>asActor(db,null,'select public.senate_votes()',[],'anon'),'42501');
 });
 await test('duplicate ballot replay is idempotent and stale changes conflict',async()=>{
  await db.query('delete from auth.sessions where user_id=$1',[id.author]);
  await reject(()=>cast(id.author,'Yes'),'PT401');
  await db.query('insert into auth.sessions values($1,$1)',[id.author]);
  const input={requestId:randomUUID(),choice:'Yes',expectedBallotVersion:0};
  await vote(id.author,'ballot',session,input);
  assert.equal((await vote(id.author,'ballot',session,input)).replayed,true);
  await reject(()=>vote(id.author,'ballot',session,{...input,choice:'No'}),'PT409');
  await reject(()=>vote(id.author,'ballot',session,{choice:'No',expectedBallotVersion:0}),'PT409');
  await cast(id.author,'No');await cast(id.author,'Yes');
  assert.equal((await read(id.author,session)).myBallot.version,3);
 });
 await test('all four choices count toward participation; open responses hide others choices and totals',async()=>{
  await cast(id.sponsor,'No');await cast(id.committeeChair,'Abstain');await cast(id.proTempore,'Present');
  for(const actor of [null,id.author,id.chair,id.proTempore,id.admin]) {
   const v=await read(actor,session);
   assert.equal(v.submittedCount,4);assert.equal(v.review,undefined);assert.equal(v.reviewRollCall,undefined);
   assert.equal(v.yes,undefined);assert.deepEqual(v.publications,[]);
   assert.ok(!JSON.stringify(v).includes('PRIVATE'));
  }
  await reject(()=>cast(id.chair,'Yes'),'PT409');
  await reject(()=>cast(id.inactive,'Yes'),'42501');
 });
 await test('locking ordinary ballots permits one restricted Chair tie ballot only',async()=>{
  await operator(id.proTempore,'begin-close');
  await reject(()=>cast(id.author,'No'),'PT409');
  assert.deepEqual((await read(id.chair,session)).chairChoices,['Yes','No']);
  await vote(id.chair,'chair-ballot',session,{choice:'Yes',expectedBallotVersion:0,reason:'Break the tied ordinary roll call.'});
  await reject(()=>vote(id.chair,'chair-ballot',session,{choice:'No',expectedBallotVersion:1,reason:'Again'}),'42501');
  assert.deepEqual((await read(id.chair,session)).chairChoices,[]);
  assert.equal((await read(null,session)).review,undefined);
  await operator(id.proTempore,'close',{reason:'Chair cast the permitted tie ballot.'});
 });
 await test('closed records remain private until Chair certification and publish exact final roll call',async()=>{
  const v=await read(id.chair,session);assert.equal(v.review.result,'Passed');assert.equal(v.review.yes,2);
  assert.deepEqual((await read(null,session)).publications,[]);
  await reject(()=>operator(id.proTempore,'publish'),'42501');
  await reject(()=>cast(id.sponsor,'Yes'),'PT409');
  await operator(id.chair,'publish');
  const pub=await read(null,session);assert.equal(pub.publications.length,1);
  assert.equal(pub.publications[0].record.result,'Passed');
  assert.ok(pub.publications[0].record.rollCall.some(r=>r.choice==='No ballot submitted'));
  assert.ok(pub.publications[0].record.rollCall.every(r=>!('profileId' in r)));
 });
 await test('Admin correction preserves publication, requires recertification, and retains history',async()=>{
  const input={profileId:profileId(id.author),choice:'No',expectedBallotVersion:3,reason:'Corrected against the certified officer record.'};
  await reject(()=>operator(id.proTempore,'correct',input),'42501');
  await operator(id.admin,'correct',input);
  let pub=await read(null,session);assert.equal(pub.publishedRevision,1);assert.equal(pub.resultRevision,2);assert.equal(pub.publications[0].record.result,'Passed');
  await operator(id.chair,'publish');pub=await read(null,session);
  assert.equal(pub.publications.length,2);assert.equal(pub.publications[0].record.result,'Failed');assert.equal(pub.publications[1].record.result,'Passed');
  await assert.rejects(db.exec("delete from senate.public_vote_records"));
  await assert.rejects(db.exec("delete from senate.vote_record_history"));
 });
 await test('snapshot and published history survive a complete logical restore',async()=>{
  const exported=await exportApplicationData(db);const restored=await createTestDatabase({seed:false});
  try {await restoreApplicationData(restored,exported);assert.deepEqual(await exportApplicationData(restored),exported);assert.deepEqual(await rpc(restored,null,'senate_public_votes',session),await read(null,session));}
  finally{await restored.close();}
 });
 await test('insufficient ballots yield Quorum Not Met despite attendance quorum',async()=>{
  session=await prepare('Insufficient participation');await operator(id.chair,'open');await cast(id.author,'Yes');
  await operator(id.chair,'begin-close');assert.deepEqual((await read(id.chair,session)).chairChoices,[]);
  await operator(id.chair,'close',{reason:'No eligible Chair exception; participation insufficient.'});
  await operator(id.chair,'publish');assert.equal((await read(null,session)).publications[0].record.result,'Quorum Not Met');
 });
 console.log(`Meeting voting passed: ${checks} scenarios. PGlite serializes connections; hosted concurrency is a separate launch check.`);
} finally {await db.close();}
