import { forbidden } from "./errors.js";
import { get } from "./db.js";

export function actorFromRequest(db, req) {
  const actorId = req.header("x-user-id") || req.body?.actorUserId;
  if (!actorId) throw forbidden("Actor user is required.");
  const user = get(db, "SELECT * FROM users WHERE id = ? AND is_active = 1", actorId);
  if (!user) throw forbidden("Active actor user was not found.");
  return user;
}

export function isSenator(user) {
  return ["Senator", "Committee Chair", "Chair of Senate", "Pro Tempore"].includes(user?.role);
}

export function isChairOfSenate(user) {
  return user?.role === "Chair of Senate";
}

export function isProTempore(user) {
  return user?.role === "Pro Tempore";
}

export function isAdmin(user) {
  return user?.role === "Admin";
}

export function isPublicViewer(user) {
  return user?.role === "Public Viewer";
}
