import express from "express";
import { actorFromRequest } from "./auth.js";
import { openDatabase } from "./db.js";
import { ApiError } from "./errors.js";
import { seedDatabase } from "./seed.js";
import {
  acceptBillForFirstReading,
  completeFirstReading,
  correctCommitteeMembership,
  fileBillByProTempore,
  getBillContext,
  listBills,
  referBillToCommittee,
  rejectBillForRevision,
  resubmitBillRevision,
  scheduleFirstReading,
  scheduleSecondReadingVote,
  submitBillDraft,
  submitCommitteeReport,
} from "./workflow-service.js";
import {
  castVote,
  closeVoteSession,
  correctClosedVoteRecord,
  getPublicClosedVotePayload,
  getPublicOpenVotePayload,
  getVoteSessionContext,
  listVoteSessions,
  openVoteSession,
} from "./voting-service.js";

export function createApp({ db = openDatabase(), seed = true } = {}) {
  if (seed) seedDatabase(db);
  const app = express();
  app.locals.db = db;
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/bills", (_req, res) => {
    res.json({ bills: listBills(db) });
  });

  app.get("/api/bills/:billId", (req, res) => {
    res.json(getBillContext(db, req.params.billId));
  });

  app.post("/api/bills", (req, res) => {
    res.status(201).json(submitBillDraft(db, actorFromRequest(db, req), req.body));
  });

  app.post("/api/bills/:billId/file", (req, res) => {
    res.json(fileBillByProTempore(db, actorFromRequest(db, req), req.params.billId));
  });

  app.post("/api/bills/:billId/accept-first-reading", (req, res) => {
    res.json(acceptBillForFirstReading(db, actorFromRequest(db, req), req.params.billId));
  });

  app.post("/api/bills/:billId/reject", (req, res) => {
    res.json(rejectBillForRevision(db, actorFromRequest(db, req), req.params.billId, req.body.rejectionNotes));
  });

  app.post("/api/bills/:billId/resubmit", (req, res) => {
    res.json(resubmitBillRevision(db, actorFromRequest(db, req), req.params.billId, req.body));
  });

  app.post("/api/bills/:billId/schedule-first-reading", (req, res) => {
    res.json(scheduleFirstReading(db, actorFromRequest(db, req), req.params.billId, req.body.meetingId));
  });

  app.post("/api/bills/:billId/complete-first-reading", (req, res) => {
    res.json(completeFirstReading(db, actorFromRequest(db, req), req.params.billId));
  });

  app.post("/api/bills/:billId/refer-committee", (req, res) => {
    res.json(referBillToCommittee(db, actorFromRequest(db, req), req.params.billId, req.body.committeeId));
  });

  app.post("/api/bills/:billId/committee-report", (req, res) => {
    res.status(201).json(submitCommitteeReport(db, actorFromRequest(db, req), req.params.billId, req.body));
  });

  app.post("/api/bills/:billId/schedule-second-reading-vote", (req, res) => {
    res.status(201).json(scheduleSecondReadingVote(db, actorFromRequest(db, req), req.params.billId, req.body));
  });

  app.get("/api/vote-sessions", (_req, res) => {
    res.json({ voteSessions: listVoteSessions(db) });
  });

  app.get("/api/vote-sessions/:voteSessionId", (req, res) => {
    res.json(getVoteSessionContext(db, req.params.voteSessionId));
  });

  app.post("/api/vote-sessions/:voteSessionId/open", (req, res) => {
    res.json(openVoteSession(db, actorFromRequest(db, req), req.params.voteSessionId, req.body));
  });

  app.post("/api/vote-sessions/:voteSessionId/close", (req, res) => {
    res.json(closeVoteSession(db, actorFromRequest(db, req), req.params.voteSessionId));
  });

  app.post("/api/vote-sessions/:voteSessionId/votes", (req, res) => {
    res.status(201).json(castVote(db, actorFromRequest(db, req), req.params.voteSessionId, req.body.choice));
  });

  app.get("/api/public/vote-sessions/:voteSessionId/open", (req, res) => {
    res.json(getPublicOpenVotePayload(db, req.params.voteSessionId));
  });

  app.get("/api/public/vote-sessions/:voteSessionId/closed", (req, res) => {
    res.json(getPublicClosedVotePayload(db, req.params.voteSessionId));
  });

  app.patch("/api/admin/committee-memberships/:membershipId", (req, res) => {
    res.json(correctCommitteeMembership(db, actorFromRequest(db, req), req.params.membershipId, req.body));
  });

  app.patch("/api/admin/vote-records/:voteRecordId", (req, res) => {
    res.json(correctClosedVoteRecord(db, actorFromRequest(db, req), req.params.voteRecordId, req.body));
  });

  app.use((error, _req, res, _next) => {
    if (error instanceof ApiError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    res.status(500).json({ error: "Internal server error." });
  });

  return app;
}
