import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../api/app.js";
import { ApiError } from "../api/errors.js";
import { createSupabaseGateway, readSupabaseConfig } from "../api/supabase-gateway.js";

const config = { supabaseUrl: "https://test.supabase.co", supabasePublishableKey: "sb_publishable_test" };
const id = "00000000-0000-4000-8000-000000000001";
const calls = [];
const gateway = {
  async verifyUser(token) {
    calls.push({ kind: "verify", token });
    if (token === "expired") throw new ApiError(401, "Session expired.");
    return { id };
  },
  async rpc(name, args, token) {
    calls.push({ kind: "rpc", name, args, token });
    if (["outsider", "inactive"].includes(token)) throw new ApiError(403, "No access to this record.");
    if (name === "senate_context") return { user: { id, role: "Senator" } };
    return { bills: [], bill: { id, version: 2 } };
  },
  async login(email) { return { access_token: email.startsWith("outsider") ? "outsider" : "verified-token", refresh_token: "fixture-refresh", expires_in: 3600 }; },
  async logout(token) { calls.push({ kind: "logout", token }); },
  async setPassword(token) { calls.push({ kind: "password", token }); },
};
const server = createApp({ config, gateway }).listen(0, "127.0.0.1");
await once(server, "listening");
const base = `http://127.0.0.1:${server.address().port}`;
let assertions = 0;
async function request(method, path, { token, body, headers = {} } = {}) {
  const res = await fetch(`${base}${path}`, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...headers }, ...(body !== undefined ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}) });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, headers: res.headers };
}
function equal(actual, expected) { assertions++; assert.deepEqual(actual, expected); }
try {
  const actions = ["file", "accept-first-reading", "reject", "defer", "resubmit", "schedule-first-reading", "complete-first-reading", "refer-committee", "committee-report", "schedule-second-reading-vote"];
  const routes = [["GET", "/api/me"], ["GET", "/api/bills"], ["GET", `/api/bills/${id}`], ["POST", "/api/bills"], ["POST", "/api/me/committee"], ["PATCH", `/api/admin/committee-memberships/${id}`], ["POST", "/api/meetings"], ["POST", `/api/meetings/${id}/publish-agenda`], ["PUT", "/api/auth/password"], ...actions.map((action) => ["POST", `/api/bills/${id}/${action}`])];
  for (const [method, path] of routes) {
    const before = calls.length;
    equal((await request(method, path, { headers: { "x-user-id": "chair" }, ...(method !== "GET" ? { body: { actorUserId: "chair", role: "Chair of Senate" } } : {}) })).status, 401);
    equal(calls.length, before);
    equal((await request(method, path, { token: "expired" })).status, 401);
  }
  for (const token of ["outsider", "inactive"]) {
    equal((await request("GET", `/api/bills/${id}`, { token })).status, 403);
    equal((await request("GET", "/api/bills", { token })).status, 403);
    equal((await request("POST", `/api/bills/${id}/accept-first-reading`, { token, body: { expectedVersion: 1 } })).status, 403);
  }
  equal((await request("POST", `/api/bills/${id}/accept-first-reading`, { token: "verified-token", body: { expectedVersion: 1, actorUserId: "chair", role: "Chair of Senate", userId: "chair" } })).status, 200);
  equal(calls.at(-1), { kind: "rpc", name: "senate_command", args: { p_action: "accept", p_bill_id: id, p_input: { expectedVersion: 1 } }, token: "verified-token" });
  equal((await request("GET", "/api/bills/not-a-uuid", { token: "verified-token" })).status, 400);
  for (const path of ["/api/vote-sessions", `/api/vote-sessions/${id}/votes`, `/api/vote-sessions/${id}/open`, `/api/public/vote-sessions/${id}/open`, `/api/public/vote-sessions/${id}/closed`, `/api/admin/vote-records/${id}`]) {
    for (const method of ["GET", "POST", "PATCH"]) equal((await request(method, path)).status, 410);
  }
  equal((await request("GET", "/api/public/bills")).status, 200);
  equal(calls.at(-1), { kind: "rpc", name: "senate_public_bills", args: undefined, token: undefined });
  const publicResponse = await request("GET", `/api/public/bills/${id}`);
  equal(publicResponse.headers.get("cache-control"), "no-store");
  equal(calls.at(-1).name, "senate_public_bill");
  equal((await request("GET", "/api/config")).data, { mode: "pilot" });
  for (const path of ["/.env", "/.git/config", "/api/schema.js", "/data/senate.sqlite", "/supabase/migrations/202609040001_pre_voting_workflow.sql", "/scripts/fixtures/legacy-api-app.js", "/lib/mock/bills.js", "/components/app.js"]) assert.notEqual((await request("GET", path)).status, 200);
  equal((await request("GET", "/")).status, 200);
  equal((await request("POST", "/api/auth/login", { body: { email: "outsider@example.test", password: "example-long-password" } })).status, 403);
  const login = await request("POST", "/api/auth/login", { body: { email: "senator@example.test", password: "example-long-password" } });
  equal(login.status, 200);
  equal(Object.keys(login.data).sort(), ["user"]);
  for (let i = 0; i < 11; i++) equal((await request("POST", "/api/auth/login", { body: { email: "senator@example.test", password: "example-long-password" } })).status, 200);
  equal((await request("PUT", "/api/auth/password", { token: "verified-token", body: { password: "short" } })).status, 400);
  equal((await request("PUT", "/api/auth/password", { token: "verified-token", body: { password: "a-long-test-password" } })).status, 200);
  equal((await request("POST", "/api/auth/logout", { token: "verified-token" })).status, 200);
  equal((await request("POST", "/api/bills", { token: "verified-token", body: "{broken" })).status, 400);
  equal((await request("POST", "/api/bills", { token: "verified-token", body: { content: "x".repeat(140000) } })).status, 413);
  equal((await request("POST", "/api/bills", { token: "verified-token", headers: { Origin: "https://foreign.example" }, body: {} })).status, 403);
  for (let i = 0; i < 10; i++) await request("POST", "/api/auth/login", { body: {} });
  equal((await request("POST", "/api/auth/login", { body: {} })).status, 429);
} finally { await new Promise((resolve) => server.close(resolve)); }

// Exercise actual Auth/PostgREST transport rather than decoding supplied identities.
const transportCalls = [];
const realGateway = createSupabaseGateway(config, async (url, options) => {
  transportCalls.push({ url, ...options });
  return new Response(JSON.stringify(url.endsWith("/user") ? { id, email_confirmed_at: "2026-09-04T00:00:00Z", user_metadata: { role: "Admin" } } : { bills: [] }), { status: 200 });
});
equal(await realGateway.verifyUser("signed-token"), { id });
equal(transportCalls[0].url, `${config.supabaseUrl}/auth/v1/user`);
equal(transportCalls[0].headers.Authorization, "Bearer signed-token");
equal(transportCalls[0].headers.apikey, config.supabasePublishableKey);
await realGateway.rpc("senate_public_bills");
equal(transportCalls.at(-1).headers.Authorization, undefined);
for (const identity of [{ id }, { id, email_confirmed_at: "now", is_anonymous: true }]) {
  const g = createSupabaseGateway(config, async () => new Response(JSON.stringify(identity)));
  await assert.rejects(g.verifyUser("token"), (e) => e.status === 401);
}
for (const [payload, status, expected] of [[{ code: "23505", detail: "private-value" }, 409, 409], [{ code: "PT409", message: "Reload before continuing." }, 409, 409], [{ message: "database-password secret" }, 500, 503]]) {
  const g = createSupabaseGateway(config, async () => new Response(JSON.stringify(payload), { status }));
  await assert.rejects(g.rpc("senate_command", {}, "token"), (e) => e.status === expected && !e.message.includes("secret") && !e.message.includes("private-value"));
}
const offline = createSupabaseGateway(config, async () => { throw new Error("credentials in provider diagnostic"); });
await assert.rejects(offline.verifyUser("token"), (e) => e.status === 503 && !e.message.includes("credentials"));
assert.throws(() => readSupabaseConfig({}), /Configure/);
assert.throws(() => readSupabaseConfig({ SUPABASE_URL: config.supabaseUrl, SUPABASE_PUBLISHABLE_KEY: "sb_secret_no" }), /Privileged/);
const legacyServiceKey = `header.${Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url")}.signature`;
assert.throws(() => readSupabaseConfig({ SUPABASE_URL: config.supabaseUrl, SUPABASE_ANON_KEY: legacyServiceKey }), /Privileged/);
assert.throws(() => readSupabaseConfig({ SUPABASE_URL: "http://remote.example", SUPABASE_PUBLISHABLE_KEY: config.supabasePublishableKey }), /HTTPS/);
console.log(`Pilot API validation passed (${assertions} counted assertions plus transport, secret-redaction, identity, and configuration rejection checks). Auth responses were local fixtures; no remote Supabase connection was used.`);
