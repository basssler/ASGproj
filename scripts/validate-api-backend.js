import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { openDatabase } from "../api/db.js";
import { seedDatabase } from "../api/seed.js";
import { createApp } from "./fixtures/legacy-api-app.js";

// Preserve the original scaffold regression checks in an isolated test harness.
process.env.NODE_ENV = "test";
const db = openDatabase(":memory:");
seedDatabase(db);
const app = createApp({ db, seed: false });
const server = createServer(app);
server.listen(0, "127.0.0.1");
await once(server, "listening");

try {
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  let response = await post(baseUrl, "/api/bills/bill-campus-transit/reject", "user-jackson", {
    rejectionNotes: "Wrong actor should fail.",
  });
  assert.equal(response.status, 403);

  response = await post(baseUrl, "/api/bills/bill-campus-transit/reject", "user-luis", {});
  assert.equal(response.status, 400);
  assert.equal(response.body.error, "Rejection notes are required.");

  response = await post(baseUrl, "/api/bills/bill-campus-transit/reject", "user-luis", {
    rejectionNotes: "Add a clearer implementation timeline before First Reading.",
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.bill.status, "Rejected for Revision");
  assert.equal(countAuditRows("bill.review.rejected", "bill-campus-transit"), 1);

  response = await post(baseUrl, "/api/bills/bill-textbook-costs/schedule-second-reading-vote", "user-luis", {
    meetingId: "meeting-2026-05-28",
    motionText: "Motion to pass before report.",
    billRevisionId: "revision-textbook-costs-1",
    committeeReportId: "missing-report",
  });
  assert.equal(response.status, 400);
  assert.equal(response.body.error, "Second Reading/vote can only be scheduled after committee report submission.");

  response = await patch(baseUrl, "/api/admin/committee-memberships/membership-maya-campus-life", "user-senator-maya", {
    committeeId: "committee-academics",
    reason: "Unauthorized correction should fail.",
  });
  assert.equal(response.status, 403);

  response = await patch(baseUrl, "/api/admin/committee-memberships/membership-maya-campus-life", "user-admin-elena", {
    committeeId: "committee-academics",
  });
  assert.equal(response.status, 400);
  assert.equal(response.body.error, "Correction reason is required.");

  response = await patch(baseUrl, "/api/admin/committee-memberships/membership-maya-campus-life", "user-admin-elena", {
    committeeId: "committee-academics",
    reason: "Correcting assigned committee after records review.",
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.committee_id, "committee-academics");
  assert.equal(countAuditRows("committee_membership.corrected", "membership-maya-campus-life"), 1);

  response = await post(baseUrl, "/api/vote-sessions/vote-test-1/votes", "user-senator-maya", { choice: "Yes" });
  assert.equal(response.status, 201);
  response = await post(baseUrl, "/api/vote-sessions/vote-test-1/close", "user-jackson", {});
  assert.equal(response.status, 403);
  response = await post(baseUrl, "/api/vote-sessions/vote-test-1/close", "user-luis", {});
  assert.equal(response.status, 200);
  assert.equal(response.body.voteSession.status, "Closed");
  assert.equal(response.body.bill.status, "Failed");
  assert.equal(countAuditRows("vote.closed", "vote-test-1"), 1);

  response = await patch(baseUrl, "/api/admin/vote-records/vote-record-parking-maya", "user-admin-elena", {
    choice: "No",
  });
  assert.equal(response.status, 400);
  response = await patch(baseUrl, "/api/admin/vote-records/vote-record-parking-maya", "user-admin-elena", {
    choice: "No",
    reason: "Correcting certified record from meeting minutes.",
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.choice, "No");
  assert.equal(countAuditRows("vote_record.corrected", "vote-record-parking-maya"), 1);

  console.log("API backend validation passed.");
} finally {
  server.close();
  db.close();
}

function countAuditRows(actionType, entityId) {
  return db.prepare("SELECT COUNT(*) AS count FROM audit_logs WHERE action_type = ? AND entity_id = ?").get(actionType, entityId).count;
}

async function post(baseUrl, path, userId, body) {
  return request(baseUrl, path, "POST", userId, body);
}

async function patch(baseUrl, path, userId, body) {
  return request(baseUrl, path, "PATCH", userId, body);
}

async function request(baseUrl, path, method, userId, body) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { "content-type": "application/json", "x-user-id": userId },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}
