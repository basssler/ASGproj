import { DatabaseSync } from "node:sqlite";
import { createSchema } from "./schema.js";

export function openDatabase(filename = process.env.SENATE_DB_PATH || "data/senate.sqlite") {
  const db = new DatabaseSync(filename);
  db.exec("PRAGMA foreign_keys = ON");
  createSchema(db);
  return db;
}

export function transaction(db, callback) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = callback();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function get(db, sql, ...params) {
  return db.prepare(sql).get(...params) || null;
}

export function all(db, sql, ...params) {
  return db.prepare(sql).all(...params);
}

export function run(db, sql, ...params) {
  return db.prepare(sql).run(...params);
}

export function serialize(value) {
  return JSON.stringify(value ?? {});
}

export function deserialize(value) {
  if (!value) return {};
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}
