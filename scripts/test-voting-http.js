// HTTP concurrency/load rehearsal with synthetic identity and PGlite.
// This exercises transport and idempotency, not hosted database lock contention.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createApp } from '../api/app.js';
import { ApiError } from '../api/errors.js';
import { createTestDatabase, fixtureIds as id, profileId, asActor, command, rpc } from './test-postgres-helpers.js';
const realPostgres=process.argv.includes('--postgres');
const db=await createTestDatabase({usePostgres:realPostgres});const people=[];
for(let i=0;i<51;i++) {
 const user=randomUUID(),profile=randomUUID();people.push({user,profile});
 await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[user,`load-${i}@example.invalid`]);
 await db.query("insert into senate.users(id,display_name,role,is_active) values($1,$2,'Senator',true)",[user,`Load Senator ${i}`]);
 await db.query("insert into senate.senator_profiles(id,user_id,first_name,last_name,constituency,term,active_status,voting_eligible) values($1,$2,'Load',$3,'Test','2026-2027','active',true)",[profile,user,String(i)]);
}
let bill=(await command(db,id.author,'submit',null,{requestId:randomUUID(),title:'Load rehearsal',billType:'Bill',sponsorSenatorProfileId:profileId(id.sponsor),documentUrl:'https://example.invalid/private',plainEnglishSummary:'Synthetic test.',submissionMethod:'Online platform',citationsConfirmed:true,numberedLinesConfirmed:true,undergraduateScopeConfirmed:true})).bill;
const move=async(actor,action,input={})=>{bill=(await command(db,actor,action,bill.id,{expectedVersion:bill.version,...input})).bill;};
const meeting=(await command(db,id.chair,'create-meeting',null,{title:'Load rehearsal',meetingDate:'2026-12-12T18:00:00-06:00',location:'Local test'})).meeting;
await move(id.proTempore,'file');await move(id.chair,'accept',{publicDocumentUrl:'https://example.invalid/public',publicDocumentSha256:'b'.repeat(64)});
await move(id.chair,'schedule-first-reading',{meetingId:meeting.id});await move(id.chair,'complete-first-reading');await move(id.chair,'refer-committee',{committeeId:id.committee});
await move(id.committeeChair,'committee-report',{recommendation:'Pass',considerationSummary:'Test.',rationale:'Test.',committeeYesCount:1,committeeNoCount:0,committeeAbstainCount:0,isUnanimous:true,majorityReport:'Test.'});
await move(id.chair,'schedule-second-reading',{meetingId:meeting.id,committeeReportId:bill.committee_report_id,motionText:'Adopt test bill.'});
const session=(await db.query('select id from senate.vote_sessions where bill_id=$1',[bill.id])).rows[0].id;
const gateway={
 async verifyUser(token){if(!people.some(p=>p.user===token)&&![id.chair,id.proTempore,id.admin].includes(token))throw new ApiError(401,'Invalid fixture token');return{id:token};},
 async rpc(name,args={},token){try{
  if(name==='senate_vote_command')return(await asActor(db,token,'select public.senate_vote_command($1,$2::uuid,$3::jsonb) as result',[args.p_action,args.p_id,JSON.stringify(args.p_input)])).rows[0].result;
  return rpc(db,token,name,args.p_id);
 }catch(e){throw new ApiError({PT400:400,PT409:409,'42501':403,'23505':409}[e.code]||500,'Rejected fixture action');}}
};
const server=createApp({config:{},gateway}).listen(0,'127.0.0.1');await once(server,'listening');const base=`http://127.0.0.1:${server.address().port}`;
const call=async(path,actor,body)=>{const res=await fetch(base+path,{method:body?'POST':'GET',headers:{...(actor?{Authorization:`Bearer ${actor}`} : {}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return{status:res.status,body:await res.json()};};
const action=(actor,name,input={})=>call(`/api/voting/${session}/${name}`,actor,{requestId:randomUUID(),...input});
try{
 assert.equal((await call(`/api/meetings/${meeting.id}/attendance`,id.proTempore,{requestId:randomUUID(),expectedVersion:0,presentProfileIds:people.map(p=>p.profile)})).status,200);
 assert.equal((await action(id.proTempore,'open',{expectedVersion:1})).status,200);
 const start=performance.now();
 const ballots=await Promise.all(people.map((p,i)=>action(p.user,'ballot',{expectedBallotVersion:0,choice:i%2?'No':'Yes'})));
 assert.ok(ballots.every(r=>r.status===200));
 const pub=await call(`/api/public/voting/${session}`);assert.equal(pub.body.submittedCount,51);assert.equal(pub.body.review,undefined);
 const version=(await call(`/api/voting/${session}`,id.chair)).body.version;
 const race=await Promise.all([action(people[0].user,'ballot',{expectedBallotVersion:1,choice:'Present'}),action(id.proTempore,'begin-close',{expectedVersion:version})]);
 assert.ok([200,409].includes(race[0].status));assert.equal(race[1].status,200);
 assert.equal((await action(people[1].user,'ballot',{expectedBallotVersion:1,choice:'Yes'})).status,409);
 assert.equal((await call(`/api/public/voting/${session}`)).body.review,undefined);
 console.log(`HTTP load rehearsal passed: 51 concurrent synthetic ballots plus officer/public reads and close race (${Math.round(performance.now()-start)} ms). Engine: ${realPostgres?'PostgreSQL with independent connections':'PGlite (serialized execution)'}. Hosted Auth and campus network remain unverified.`);
}finally{await new Promise(r=>server.close(r));await db.close();}
