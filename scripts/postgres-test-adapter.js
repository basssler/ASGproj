// Opt-in real PostgreSQL 17 integration. A fresh empty LOCAL database is required.
import pg from 'pg';
export async function createDisposablePostgresDatabase() {
 if(process.env.SENATE_DISPOSABLE_DATABASE!=='YES')throw new Error('Set SENATE_DISPOSABLE_DATABASE=YES only for a fresh disposable localhost database.');
 const url=new URL(process.env.REHEARSAL_DATABASE_URL||'');
 if(!['postgres:','postgresql:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw new Error('This fixture harness refuses remote databases, including the pilot project.');
 const pool=new pg.Pool({connectionString:url.href,max:65});
 const present=await pool.query("select to_regnamespace('senate') as senate,to_regnamespace('auth') as auth,current_setting('server_version_num')::integer as version");
 if(present.rows[0].senate || present.rows[0].auth || Math.floor(present.rows[0].version/10000)!==17){await pool.end();throw new Error('Use a fresh empty PostgreSQL 17 database. Existing schemas are never reset.');}
 return {
  query:(sql,params)=>pool.query(sql,params),exec:sql=>pool.query(sql),
  async transaction(fn){const client=await pool.connect();try{await client.query('begin');const result=await fn({query:(sql,params)=>client.query(sql,params),exec:sql=>client.query(sql)});await client.query('commit');return result;}catch(e){await client.query('rollback');throw e;}finally{client.release();}},
  close:()=>pool.end(),
 };
}
