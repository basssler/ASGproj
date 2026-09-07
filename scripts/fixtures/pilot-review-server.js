// Local browser QA only. This module is never served/imported by the pilot API.
import { pathToFileURL } from "node:url";
import { readFile } from "node:fs/promises";
import express from "express";
import { createApp } from "../../api/app.js";
import { ApiError } from "../../api/errors.js";
import { createTestDatabase, fixtureIds, command, rpc, asActor } from "../test-postgres-helpers.js";

export async function createReviewServer() {
  if (process.env.NODE_ENV !== "test") throw new Error("Local review fixtures require NODE_ENV=test.");
  const db = await createTestDatabase();
  if (process.env.VOTING_REVIEW === 'true') await (await import('./prepare-voting-review.js')).prepareVotingReview(db);
  const accounts = Object.fromEntries(["author", "sponsor", "chair", "proTempore", "committeeChair", "admin", "unconfirmedCommittee"].map((role) => [`${role}@example.invalid`, fixtureIds[role]]));
  const issued = new Map();
  const gateway = {
    async login(email, password) {
      if (!accounts[email] || password !== "local-review-only") throw new ApiError(401, "Use a local fixture account.");
      const token = crypto.randomUUID(); issued.set(token, accounts[email]);
      return { access_token: token, refresh_token: token, expires_in: 3600 };
    },
    async refresh(token) {
      if (!issued.has(token)) throw new ApiError(401, 'Invalid local fixture refresh session.');
      return { access_token: token, refresh_token: token, expires_in: 3600 };
    },
    async verifyUser(token) {
      if (!issued.has(token)) throw new ApiError(401, "Invalid local fixture session.");
      return { id: issued.get(token) };
    },
    async logout(token) { issued.delete(token); },
    async setPassword() { throw new ApiError(400, "Password setup requires real Supabase Auth; it is not simulated by this review fixture."); },
    async rpc(name, args = {}, token) {
      try {
        const actor = issued.get(token) || null;
        if (name === 'senate_vote_command') return (await asActor(db,actor,'select public.senate_vote_command($1,$2::uuid,$3::jsonb) as result',[args.p_action,args.p_id,JSON.stringify(args.p_input)])).rows[0].result;
        return name === "senate_command" ? await command(db, actor, args.p_action, args.p_bill_id, args.p_input) : await rpc(db, actor, name, args.p_bill_id || args.p_meeting_id || args.p_id);
      } catch (error) {
        const status = { PT400:400, PT401:401, PT403:403, PT404:404, PT409:409, "42501": 403, P0002: 404, "40001": 409, "23505": 409, "22023": 400, "23514": 400, "23502": 400, "23503": 400, "22P02": 400 }[error.code] || 500;
        throw new ApiError(status, status === 500 ? "Local fixture operation failed." : error.message);
      }
    },
  };
  const app = express();
  app.get(["/", "/index.html"], async (_req, res) => {
    const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
    res.type("html").send(html.replace("<body>", '<body><div class="demo-mode-banner">Local fixture review · Synthetic records and simulated login · Restart clears data</div>'));
  });
  app.use(createApp({ config: { supabaseUrl: "http://127.0.0.1", supabasePublishableKey: "sb_publishable_fixture" }, gateway }));
  return { app, db };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { app, db } = await createReviewServer();
  const server = app.listen(4317, "127.0.0.1", () => console.log("LOCAL FIXTURE REVIEW ONLY: http://127.0.0.1:4317 — in-memory PostgreSQL, simulated login, no Supabase connection. Test emails: author/chair/proTempore/committeeChair/admin@example.invalid; password local-review-only."));
  const close = () => server.close(async () => { await db.close(); process.exit(0); });
  process.on("SIGINT", close); process.on("SIGTERM", close);
}
