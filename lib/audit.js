import { isAdmin, isChairOfSenate, isProTempore } from "./permissions.js";
import { auditLogs } from "./mock/audit-logs.js";

export function appendAuditLog({ actorUserId, actionType, entityType, entityId, oldValue, newValue, reason, metadata } = {}) {
  if (!actorUserId) return failure("Audit actor is required.");
  if (!actionType) return failure("Audit action is required.");
  if (!entityType) return failure("Audit entity type is required.");
  if (!entityId) return failure("Audit entity is required.");
  if (!reason?.trim()) return failure("Correction reason is required.");

  const entry = {
    id: `audit-${slugify(entityId)}-${slugify(actionType)}-${Date.now()}-${auditLogs.length}`,
    actorUserId,
    actionType,
    entityType,
    entityId,
    oldValue: serializeAuditValue(oldValue),
    newValue: serializeAuditValue(newValue),
    reason: reason.trim(),
    createdAt: new Date().toISOString(),
    metadata: metadata || {},
  };
  auditLogs.push(entry);
  return success({ auditLog: entry });
}

export function getAuditLogs() {
  return [...auditLogs].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export function getAuditLogsForEntity(entityType, entityId) {
  return getAuditLogs().filter((entry) => entry.entityType === entityType && entry.entityId === entityId);
}

export function canViewAuditLog(user) {
  return Boolean(user && (isAdmin(user) || isChairOfSenate(user) || isProTempore(user)));
}

export function getVisibleAuditLogsForUser(user) {
  return canViewAuditLog(user) ? getAuditLogs() : [];
}

function serializeAuditValue(value) {
  if (value === undefined) return null;
  if (typeof value === "string" || value === null) return value;
  return JSON.stringify(value);
}

function success(data) {
  return { ok: true, ...data };
}

function failure(error) {
  return { ok: false, error };
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 48);
}
