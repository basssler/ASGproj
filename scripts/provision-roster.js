// Local operator tool only. Never import this module into the application server.
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import pg from 'pg';

const PROJECT='ktdiekjatftzyzeseqzq';
const roles=['Senator','Committee Chair','Chair of Senate','Pro Tempore','Admin'];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function validateRoster(document) {
  if (!document || document.projectRef!==PROJECT || document.term!=='2026-2027' || !Array.isArray(document.users) || !document.users.length || document.users.length>100) throw new Error('Use this project, the current term, and 1–100 roster entries.');
  const seen=new Set();
  for(const user of document.users) {
    if(typeof user.email!=='string' || !/^[^\s@]+@uark\.edu$/i.test(user.email)) throw new Error('Every entry requires an official UARK email address.');
    const email=user.email.trim().toLowerCase();if(seen.has(email)) throw new Error('Duplicate roster email.');seen.add(email);user.email=email;
    if(!roles.includes(user.role) || typeof user.votingEligible!=='boolean') throw new Error('Every entry needs an explicit role and voting eligibility.');
    for(const key of ['firstName','lastName','constituency']) if(typeof user[key]!=='string' || !user[key].trim() || user[key].length>160) throw new Error(`Every entry needs a valid ${key}.`);
    if(user.committeeId!==null && !uuid.test(user.committeeId||'')) throw new Error('Committee ID must be an existing UUID or null.');
    if(user.role==='Committee Chair' && !user.committeeId) throw new Error('A committee chair requires an assigned committee.');
    if(user.role==='Admin' && user.votingEligible) throw new Error('Technical Admin does not receive a legislative ballot.');
  }
  if(document.users.filter(u=>u.role==='Chair of Senate').length!==1) throw new Error('The official roster must identify exactly one Chair of Senate.');
  if(document.users.filter(u=>u.role==='Pro Tempore').length!==1) throw new Error('The official roster must identify exactly one Pro Tempore.');
  const chairs=document.users.filter(u=>u.role==='Committee Chair').map(u=>u.committeeId);
  if(new Set(chairs).size!==chairs.length) throw new Error('A committee cannot have two chairs.');
  if(!document.users.some(u=>u.email===document.maintainerEmail?.toLowerCase() && u.role==='Admin')) throw new Error('Identify the approved technical Admin as maintainerEmail.');
  return document;
}

export async function provisionRoster(document,{databaseUrl,adminKey,origin,output,apply=false,fetchImpl=fetch,createDatabase=options=>new pg.Client(options)}) {
  validateRoster(document);
  const summary={projectRef:PROJECT,accounts:document.users.length,ordinaryRoll:document.users.filter(u=>u.votingEligible&&!['Chair of Senate','Admin'].includes(u.role)).length,applied:false};
  if(!apply) return summary;
  if(!/^https:\/\/[^/]+$/.test(origin||'')) throw new Error('Set the exact approved HTTPS app origin.');
  if(!adminKey || !databaseUrl || !output) throw new Error('Privileged provisioning credentials and a private output path are required.');
  const dbUrl=new URL(databaseUrl);
  if(dbUrl.protocol!=='postgresql:' && dbUrl.protocol!=='postgres:') throw new Error('A PostgreSQL connection is required.');
  if(dbUrl.hostname!==`db.${PROJECT}.supabase.co` && !(dbUrl.hostname.endsWith('.pooler.supabase.com') && decodeURIComponent(dbUrl.username)===`postgres.${PROJECT}`)) throw new Error('Connection does not identify the approved Supabase project.');
  if(dbUrl.searchParams.has('sslmode') || dbUrl.searchParams.has('sslcert') || dbUrl.searchParams.has('sslrootcert')) throw new Error('Remove SSL URL overrides; this tool requires verified TLS.');
  // Reserve the private output before any external side effect. Never overwrite links.
  await writeFile(output,JSON.stringify({status:'Provisioning incomplete; do not distribute.'}),{flag:'wx',mode:0o600});
  const db=createDatabase({connectionString:databaseUrl,ssl:{rejectUnauthorized:true}});
  const auth=async(path,body)=>{
    const headers={apikey:adminKey,'Content-Type':'application/json'};
    // New sb_secret keys authenticate through apikey. Legacy service_role JWTs
    // still require the bearer header expected by the Auth Admin API.
    if(!adminKey.startsWith('sb_secret_')) headers.Authorization=`Bearer ${adminKey}`;
    const response=await fetchImpl(`https://${PROJECT}.supabase.co/auth/v1/admin/${path}`,{method:body?'POST':'GET',headers,...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(20000)});
    if(!response.ok) throw new Error(`Auth provisioning failed (${response.status}); no provider diagnostics or credentials were logged.`);
    return response.json();
  };
  try {
    await db.connect();
    const settings=await db.query('select current_session from senate.settings where singleton');
    if(settings.rows[0]?.current_session!==document.term) throw new Error('Database term differs from the reviewed roster.');
    const existing=await db.query('select u.id,a.email from senate.users u join auth.users a on a.id=u.id');
    if(existing.rows.some(row=>document.users.some(u=>u.email===row.email?.toLowerCase()))) throw new Error('Some identities are already provisioned. Use reviewed audited corrections rather than overwriting their roles.');
    for(const committeeId of new Set(document.users.map(u=>u.committeeId).filter(Boolean))) if(!(await db.query('select id from senate.committees where id=$1 and is_active',[committeeId])).rowCount) throw new Error('An assigned committee is unavailable.');
    const links=[];
    for(const user of document.users) {
      const existingAuth=(await db.query('select id,email_confirmed_at from auth.users where lower(email)=$1',[user.email])).rows[0];
      const generated=await auth('generate_link',{type:existingAuth?.email_confirmed_at?'recovery':'invite',email:user.email,redirect_to:origin+'/'});
      const authUser=generated.user || generated;const link=generated.action_link || generated.properties?.action_link;
      if(!uuid.test(authUser.id||'') || typeof link!=='string' || !link.startsWith(`https://${PROJECT}.supabase.co/auth/v1/verify?`)) throw new Error('Auth returned an unexpected invitation format.');
      links.push({email:user.email,userId:authUser.id,invitation:link});
      // Checkpoint locally in case later provisioning fails. Never print links.
      await writeFile(output,JSON.stringify({status:'Incomplete; do not distribute until roster transaction commits.',links},null,2),{mode:0o600});
    }
    const actor=links.find(u=>u.email===document.maintainerEmail.toLowerCase()).userId;
    await db.query('begin');
    for(const user of document.users) {
      const userId=links.find(u=>u.email===user.email).userId;
      await db.query('insert into senate.users(id,display_name,role,is_active) values($1,$2,$3,true)',[userId,`${user.firstName} ${user.lastName}`,user.role]);
    }
    for(const user of document.users) {
      const userId=links.find(u=>u.email===user.email).userId;
      const profile=(await db.query('insert into senate.senator_profiles(user_id,first_name,last_name,constituency,term,active_status,voting_eligible,assigned_committee_id) values($1,$2,$3,$4,$5,\'active\',$6,$7) returning id',[userId,user.firstName,user.lastName,user.constituency,document.term,user.votingEligible,user.committeeId])).rows[0];
      if(user.role==='Committee Chair') {
        const result=await db.query('update senate.committees set chair_senator_profile_id=$1 where id=$2 and chair_senator_profile_id is null',[profile.id,user.committeeId]);
        if(result.rowCount!==1) throw new Error('A committee already has a chair; an audited correction is required.');
      }
      // Committee assignment is recorded as an audited provisional assignment;
      // membership confirmation stays with the senator in the application.
      await db.query('insert into senate.audit_logs(actor_user_id,action_type,entity_type,entity_id,new_value,reason) values($1,\'roster.provisioned\',\'User\',$2,$3,\'Approved official roster bootstrap.\')',[actor,userId,JSON.stringify({role:user.role,votingEligible:user.votingEligible,assignedCommitteeId:user.committeeId,term:document.term})]);
    }
    await db.query('commit');
    await writeFile(output,JSON.stringify({status:'Roster committed. Deliver each private link only to its listed recipient.',origin,links},null,2),{mode:0o600});
    return {...summary,applied:true};
  } catch(error) {try{await db.query('rollback');}catch{} throw new Error('Provisioning stopped. Inspect private output and account state before retrying; do not distribute incomplete links.',{cause:error});}
  finally {await db.end();}
}

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const [mode,input,output]=process.argv.slice(2);
  try {
    if(!['--check','--apply'].includes(mode)||!input) throw new Error('Usage: node scripts/provision-roster.js --check roster.json OR --apply roster.json PRIVATE_OUTPUT.json');
    const document=JSON.parse(await readFile(input,'utf8'));
    const result=await provisionRoster(document,{apply:mode==='--apply',databaseUrl:process.env.PROVISION_DATABASE_URL,adminKey:process.env.PROVISION_SUPABASE_SECRET,origin:process.env.PUBLIC_APP_ORIGIN,output});
    console.log(JSON.stringify(result));
  } catch(error) {console.error(error.message);process.exitCode=1;}
}
