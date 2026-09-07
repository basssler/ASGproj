import { randomUUID } from 'node:crypto';
import { fixtureIds as id,profileId,command } from '../test-postgres-helpers.js';
export async function prepareVotingReview(db){
 if(process.env.NODE_ENV!=='test')throw new Error('Synthetic review only.');
 const meeting=(await command(db,id.chair,'create-meeting',null,{title:'Synthetic meeting rehearsal',meetingDate:'2026-12-12T18:00:00-06:00',location:'Local fixture chamber'})).meeting;
 let bill=(await command(db,id.author,'submit',null,{requestId:randomUUID(),title:'Campus accessibility review — synthetic',billType:'Resolution',sponsorSenatorProfileId:profileId(id.sponsor),documentUrl:'https://example.invalid/private.pdf',plainEnglishSummary:'Synthetic review of undergraduate access.',submissionMethod:'Online platform',citationsConfirmed:true,numberedLinesConfirmed:true,undergraduateScopeConfirmed:true})).bill;
 const move=async(actor,action,input={})=>{bill=(await command(db,actor,action,bill.id,{expectedVersion:bill.version,...input})).bill;};
 await move(id.proTempore,'file');await move(id.chair,'accept',{publicDocumentUrl:'https://example.invalid/public.pdf',publicDocumentSha256:'c'.repeat(64)});
 await move(id.chair,'schedule-first-reading',{meetingId:meeting.id});await move(id.chair,'complete-first-reading');await move(id.chair,'refer-committee',{committeeId:id.committee});
 await move(id.committeeChair,'committee-report',{recommendation:'Pass',considerationSummary:'Test review.',rationale:'Test rationale.',committeeYesCount:3,committeeNoCount:0,committeeAbstainCount:0,isUnanimous:true,majorityReport:'Test majority.'});
 await move(id.chair,'schedule-second-reading',{meetingId:meeting.id,committeeReportId:bill.committee_report_id,motionText:'Adopt the synthetic campus accessibility resolution.'});
}
