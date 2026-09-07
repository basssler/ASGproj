import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../api/app.js';
import { createSessions } from '../api/sessions.js';
import { ApiError } from '../api/errors.js';
const actor='10000000-0000-4000-8000-000000000001';
let refreshes=0, logouts=0, expired=false;
const gateway={
 async login(){return {access_token:'access-in-cookie',refresh_token:'private-refresh',expires_in:3600};},
 async verifyUser(token){if(!['access-in-cookie','fresh-access'].includes(token)|| (expired&&token==='access-in-cookie'))throw new ApiError(401,'Expired');return{id:actor};},
 async refresh(token){refreshes++;if(token!=='private-refresh')throw new ApiError(401,'Expired');await new Promise(r=>setTimeout(r,25));return{access_token:'fresh-access',refresh_token:'rotated-refresh',expires_in:3600};},
 async rpc(name){return name==='senate_readiness'?{ok:true,schemaVersion:'202609040002',databaseVerified:true}:{user:{id:actor,role:'Senator'}};},
 async logout(){logouts++;},async setPassword(){},
};
const server=createApp({config:{supabaseUrl:'https://test.supabase.co',supabasePublishableKey:'sb_publishable_fixture'},gateway}).listen(0,'127.0.0.1');
await once(server,'listening');const base=`http://127.0.0.1:${server.address().port}`;
const req=(path,{cookie,body,origin=base,header=true}={})=>fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(cookie?{Cookie:cookie}:{}),...(body!==undefined?{'Content-Type':'application/json',Origin:origin}:{}),...(header?{'X-Senate-Request':'1'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
const jar=res=>res.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
try{
 const login=await req('/api/auth/login',{body:{email:'senator@uark.edu',password:'long-test-password'}});
 assert.equal(login.status,200);const body=await login.json();assert.deepEqual(Object.keys(body),['user']);
 assert.ok(login.headers.getSetCookie().every(c=>c.includes('HttpOnly')&&c.includes('SameSite=Strict')));
 const cookie=jar(login);assert.equal((await req('/api/me',{cookie})).status,200);
 const campusLogins=await Promise.all(Array.from({length:51},(_,i)=>req('/api/auth/login',{body:{email:`senator-${i}@uark.edu`,password:'long-test-password'}})));
 assert.ok(campusLogins.every(r=>r.status===200),'A shared campus IP must permit the roster to sign in concurrently');
 // Another page navigation carries the same cookies, without JS token state.
 assert.equal((await req('/api/me',{cookie})).status,200);
 assert.equal((await req('/api/auth/refresh',{cookie,body:{},header:false})).status,403);
 assert.equal((await req('/api/auth/refresh',{cookie,body:{},origin:'https://attacker.invalid'})).status,403);
 expired=true;assert.equal((await req('/api/me',{cookie})).status,401);
 const rotated=await Promise.all(Array.from({length:8},()=>req('/api/auth/refresh',{cookie,body:{}})));
 assert.ok(rotated.every(r=>r.status===200));assert.equal(refreshes,1);
 assert.equal((await req('/api/me',{cookie:jar(rotated[0])})).status,200);
 const logout=await req('/api/auth/logout',{cookie,body:{}});assert.equal(logout.status,200);assert.equal(logouts,1);
 assert.ok(logout.headers.getSetCookie().every(c=>c.includes('Expires=Thu, 01 Jan 1970')));
 assert.equal((await req('/api/auth/refresh',{cookie,body:{}})).status,401);
 assert.equal((await req('/api/ready')).status,200);
 const freshLogout=createSessions(gateway,{secure:false});
 await freshLogout.logout({get:()=>cookie},{clearCookie(){}});
 assert.equal(logouts,2,'Expired access token logout refreshes and revokes the upstream session');
 const writes=[];createSessions(gateway,{secure:true}).write({cookie:(...args)=>writes.push(args)},{access_token:'x',refresh_token:'y',expires_in:3600});
 assert.ok(writes.every(([name,,options])=>name.startsWith('__Host-')&&options.secure&&options.httpOnly&&options.path==='/'));
 console.log('Session checks passed: cookie-only login, page reload, CSRF, expiry, concurrent refresh, logout, Secure production attributes, readiness. Auth is simulated.');
}finally{await new Promise(r=>server.close(r));}
