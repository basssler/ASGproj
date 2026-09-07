// Owner-run manual recovery. No public endpoint and no automatic email.
import pg from 'pg';
import { writeFile } from 'node:fs/promises';
const project='ktdiekjatftzyzeseqzq';
const [email,output]=process.argv.slice(2);
let db;
try {
 if(!/^[^\s@]+@uark\.edu$/i.test(email||'') || !output) throw new Error('Usage: node scripts/recover-account.js VERIFIED_EMAIL PRIVATE_OUTPUT.json');
 const connection=new URL(process.env.PROVISION_DATABASE_URL||'');
 if(!['postgres:','postgresql:'].includes(connection.protocol) || (connection.hostname!==`db.${project}.supabase.co` && !(connection.hostname.endsWith('.pooler.supabase.com')&&decodeURIComponent(connection.username)===`postgres.${project}`)) || [...connection.searchParams.keys()].some(k=>k.startsWith('ssl'))) throw new Error('Use the approved project database connection without SSL overrides.');
 const secret=process.env.PROVISION_SUPABASE_SECRET,origin=process.env.PUBLIC_APP_ORIGIN;
 if(!secret || !/^https:\/\/[^/]+$/.test(origin||'')) throw new Error('Owner must supply the private provisioning secret and exact approved HTTPS origin.');
 await writeFile(output,JSON.stringify({status:'Incomplete; do not distribute.'}),{flag:'wx',mode:0o600});
 db=new pg.Client({connectionString:connection.href,ssl:{rejectUnauthorized:true}});await db.connect();
 const users=await db.query('select u.id from senate.users u join auth.users a on a.id=u.id where lower(a.email)=$1 and u.is_active and a.email_confirmed_at is not null',[email.toLowerCase()]);
 if(users.rowCount!==1)throw new Error('Recovery requires an existing active, confirmed, approved roster account.');
 const headers={apikey:secret,'Content-Type':'application/json'};
 if(!secret.startsWith('sb_secret_')) headers.Authorization=`Bearer ${secret}`;
 const response=await fetch(`https://${project}.supabase.co/auth/v1/admin/generate_link`,{method:'POST',headers,body:JSON.stringify({type:'recovery',email:email.toLowerCase(),redirect_to:origin+'/'}),signal:AbortSignal.timeout(20000),redirect:'error'});
 if(!response.ok)throw new Error('Supabase rejected recovery link generation.');
 const result=await response.json(),link=result.action_link||result.properties?.action_link;
 if(typeof link!=='string'||!link.startsWith(`https://${project}.supabase.co/auth/v1/verify?`))throw new Error('Unexpected recovery response.');
 // Auth already audits administrative link generation. Do not put the link in app audit.
 await writeFile(output,JSON.stringify({status:'Deliver privately to the listed recipient only.',email:email.toLowerCase(),recovery:link},null,2),{mode:0o600});
 console.log('Recovery link saved to the chosen private file; no email was sent.');
} catch { console.error('Recovery stopped. Verify the approved account, private configuration, and output file before retrying. No credential or link was logged.');process.exitCode=1; }
finally {if(db)await db.end();}
