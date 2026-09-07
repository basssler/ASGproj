import express from "express";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { ApiError } from "./errors.js";
import { bearerFromRequest, createSupabaseGateway, readSupabaseConfig } from "./supabase-gateway.js";
import { createSessions } from './sessions.js';

const root = fileURLToPath(new URL("../", import.meta.url));
const billActions = {
  file: "file", "accept-first-reading": "accept", reject: "reject", defer: "defer", resubmit: "resubmit",
  "schedule-first-reading": "schedule-first-reading", "complete-first-reading": "complete-first-reading",
  "refer-committee": "refer-committee", "committee-report": "committee-report", "schedule-second-reading-vote": "schedule-second-reading",
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function requireId(id) {
  if (!uuid.test(id || "")) throw new ApiError(400, "A valid record ID is required.");
  return id;
}

export function createApp({ config = readSupabaseConfig(), gateway = createSupabaseGateway(config), serveFrontend = true } = {}) {
  const app = express();
  const sessions = createSessions(gateway);
  if (process.env.NODE_ENV === 'production' && !/^https:\/\/[^/]+$/.test(process.env.PUBLIC_APP_ORIGIN || '')) throw new Error('Production requires an exact HTTPS PUBLIC_APP_ORIGIN.');
  if (process.env.TRUST_PROXY_HOPS) app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS));
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.set({ "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY",
      "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'" });
    next();
  });
  app.use("/api", (_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
  app.use(express.json({ limit: "128kb", strict: true }));
  app.use("/api", (req, _res, next) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && sessions.hasCookie(req) && req.get('X-Senate-Request') !== '1') throw new ApiError(403, 'A same-origin portal request is required.');
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.get("origin")) {
      const expected = process.env.PUBLIC_APP_ORIGIN || `${req.protocol}://${req.get("host")}`;
      if (req.get("origin") !== expected) throw new ApiError(403, "Requests must originate from the Senate portal.");
    }
    next();
  });
  app.get("/api/health", (_req, res) => res.json({ ok: true, mode: "pilot", databaseVerified: false }));
  app.get('/api/ready', async (_req, res) => {
    const result = await gateway.rpc('senate_readiness');
    if (!result?.ok || result.schemaVersion !== '202609040002') throw new ApiError(503, 'The database release is not ready.');
    res.json(result);
  });
  app.get("/api/config", (_req, res) => res.json({ mode: "pilot" }));
  app.get('/api/public/voting', async (_req, res) => res.json(await gateway.rpc('senate_public_votes')));
  app.get('/api/public/voting/:id', async (req, res) => res.json(await gateway.rpc('senate_public_votes', { p_id: requireId(req.params.id) })));
  // No SQLite/vote service is imported. Prototype routes are closed for all methods.
  app.use(["/api/vote-sessions", "/api/public/vote-sessions", "/api/admin/vote-records"], (_req, res) => res.status(410).json({ error: "Live voting and final vote publication are not available in this milestone." }));
  app.get("/api/public/bills", async (_req, res) => res.json(await gateway.rpc("senate_public_bills")));
  app.get("/api/public/bills/:billId", async (req, res) => res.json(await gateway.rpc("senate_public_bill", { p_bill_id: requireId(req.params.billId) })));
  app.get("/api/public/meetings", async (_req, res) => res.json(await gateway.rpc("senate_public_agendas")));
  app.get("/api/public/meetings/:meetingId/agenda", async (req, res) => res.json(await gateway.rpc("senate_public_agenda", { p_meeting_id: requireId(req.params.meetingId) })));

  const attempts = new Map();
  app.post("/api/auth/login", async (req, res) => {
    const now = Date.now();
    for (const [key, value] of attempts) if (value.until <= now) attempts.delete(key);
    const { email, password } = req.body || {};
    const key = `${req.ip}:${typeof email==='string' ? email.trim().toLowerCase().slice(0,254) : '<invalid>'}`;
    const bucket = attempts.get(key) || { count: 0, pending: 0, until: now + 15 * 60 * 1000 };
    if (bucket.count + bucket.pending >= 10 || (!attempts.has(key) && attempts.size >= 10000)) throw new ApiError(429, "Too many sign-in attempts for this account. Wait 15 minutes before trying again.");
    bucket.pending++; attempts.set(key,bucket);
    try {
    if (typeof email !== "string" || email.length > 254 || !email.includes("@") || typeof password !== "string" || password.length < 1 || password.length > 1024) throw new ApiError(400, "Enter your invited email and password.");
    const session = await gateway.login(email.trim(), password);
    await gateway.verifyUser(session.access_token);
    const context = await gateway.rpc("senate_context", {}, session.access_token);
    sessions.write(res, session);
    res.json({ user: context.user });
    } catch(error) { if ([400,401,403].includes(error.status)) bucket.count++; throw error; }
    finally { bucket.pending--; }
  });
  app.post('/api/auth/refresh', async (req, res) => { await sessions.refresh(req, res); res.json({ ok: true }); });
  app.post('/api/auth/invite-session', async (req, res) => {
    const { token, refreshToken } = req.body || {};
    if (typeof token !== 'string' || typeof refreshToken !== 'string' || token.length > 16384 || refreshToken.length > 16384) throw new ApiError(400, 'A complete invitation session is required.');
    const original = await gateway.verifyUser(token);
    const refreshed = await gateway.refresh(refreshToken);
    const verified = await gateway.verifyUser(refreshed.access_token);
    if (original.id !== verified.id) throw new ApiError(401, 'Invitation sessions do not match.');
    await gateway.rpc('senate_context', {}, refreshed.access_token);
    sessions.write(res, refreshed); res.json({ ok: true });
  });
  app.post('/api/auth/logout', async (req, res) => {
    if (sessions.hasCookie(req)) await sessions.logout(req, res);
    else { const token = bearerFromRequest(req); await gateway.verifyUser(token); await gateway.logout(token); sessions.clear(res); }
    res.json({ ok: true });
  });
  app.use("/api", async (req, _res, next) => {
    req.senateToken = sessions.token(req) || bearerFromRequest(req);
    req.verifiedUser = await gateway.verifyUser(req.senateToken);
    next();
  });
  app.get('/api/voting', async (req, res) => res.json(await gateway.rpc('senate_votes', {}, req.senateToken)));
  app.get('/api/voting/:id', async (req, res) => res.json(await gateway.rpc('senate_votes', { p_id: requireId(req.params.id) }, req.senateToken)));
  for (const action of ['open','ballot','chair-ballot','begin-close','close','publish','correct']) {
    app.post(`/api/voting/:id/${action}`, async (req, res) => res.json(await gateway.rpc('senate_vote_command', { p_action: action, p_id: requireId(req.params.id), p_input: req.body || {} }, req.senateToken)));
  }
  app.post('/api/meetings/:id/attendance', async (req, res) => res.json(await gateway.rpc('senate_vote_command', { p_action: 'attendance', p_id: requireId(req.params.id), p_input: req.body || {} }, req.senateToken)));
  app.put("/api/auth/password", async (req, res) => {
    await gateway.rpc("senate_context", {}, req.senateToken);
    const password = req.body?.password;
    if (typeof password !== "string" || password.length < 12 || password.length > 1024) throw new ApiError(400, "Use a password of at least 12 characters.");
    await gateway.setPassword(req.senateToken, password);
    res.json({ ok: true });
  });
  app.get("/api/me", async (req, res) => res.json(await gateway.rpc("senate_context", {}, req.senateToken)));
  app.get("/api/bills", async (req, res) => res.json(await gateway.rpc("senate_bills", {}, req.senateToken)));
  app.get("/api/bills/:billId", async (req, res) => res.json(await gateway.rpc("senate_bill", { p_bill_id: requireId(req.params.billId) }, req.senateToken)));
  const command = async (req, action, billId = null, extra = {}) => {
    const input = { ...(req.body || {}), ...extra };
    for (const field of ["actorUserId", "actor_user_id", "userId", "role", "is_active", "voting_eligible"]) delete input[field];
    return gateway.rpc("senate_command", { p_action: action, p_bill_id: billId, p_input: input }, req.senateToken);
  };
  app.post("/api/bills", async (req, res) => res.status(201).json(await command(req, "submit")));
  for (const [path, action] of Object.entries(billActions)) app.post(`/api/bills/:billId/${path}`, async (req, res) => res.json(await command(req, action, requireId(req.params.billId))));
  app.post("/api/me/committee", async (req, res) => res.json(await command(req, "confirm-committee")));
  app.post("/api/admin/committee-memberships", async (req, res) => res.status(201).json(await command(req, "correct-membership")));
  app.patch("/api/admin/committee-memberships/:membershipId", async (req, res) => res.json(await command(req, "correct-membership", null, { membershipId: requireId(req.params.membershipId) })));
  app.post("/api/meetings", async (req, res) => res.status(201).json(await command(req, "create-meeting")));
  app.post("/api/meetings/:meetingId/publish-agenda", async (req, res) => res.json(await command(req, "publish-agenda", null, { meetingId: requireId(req.params.meetingId) })));
  app.use("/api", (_req, res) => res.status(404).json({ error: "API route not found." }));
  if (serveFrontend) {
    // Never serve the repository root: it contains credentials, SQL, and internal fixtures.
    for (const file of ["index.html", "main.js", "styles.css"]) app.get(file === "index.html" ? ["/", "/index.html"] : `/${file}`, (_req, res) => res.sendFile(join(root, file)));
    app.use("/components/pilot", express.static(join(root, "components/pilot"), { dotfiles: "deny" }));
    for (const file of ["api-client.js", "html.js"]) app.get(`/lib/${file}`, (_req, res) => res.sendFile(join(root, "lib", file)));
    app.use("/assets", express.static(join(root, "assets"), { dotfiles: "deny" }));
  }
  app.use((_req, res) => res.status(404).send("Not found"));
  app.use((error, _req, res, _next) => {
    if (error instanceof ApiError) return res.status(error.status).json({ error: error.message });
    if (error.type === "entity.too.large") return res.status(413).json({ error: "Request is too large." });
    if (error.type === "entity.parse.failed") return res.status(400).json({ error: "Request must contain valid JSON." });
    res.status(500).json({ error: "Internal server error." });
  });
  return app;
}
