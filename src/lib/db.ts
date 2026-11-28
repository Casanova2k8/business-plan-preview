import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

/**
 * The app's temporary database: a SQLite file opened with Node's built-in
 * `node:sqlite`. Its location comes from `DB_PATH` (the Docker image sets it
 * to a volume), defaulting to `.data/business-plan.db` in the working directory.
 */

export type User = { id: number; email: string; name: string | null };

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY,
    email         TEXT NOT NULL UNIQUE,
    name          TEXT,
    password_hash TEXT,
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS documents (
    id          INTEGER PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    template_id TEXT NOT NULL,
    title       TEXT NOT NULL,
    answers     TEXT NOT NULL DEFAULT '{}',
    chat        TEXT NOT NULL DEFAULT '[]',
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS documents_by_user ON documents (user_id, updated_at);
`;

/** Opens a database at `file` (or `:memory:`) and creates any missing tables. */
export function openDb(file: string): DatabaseSync {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  // Databases from BP-4 have a users table without passwords.
  const columns = db.prepare("PRAGMA table_info(users)").all() as { name: string }[];
  if (!columns.some((c) => c.name === "password_hash")) db.exec("ALTER TABLE users ADD COLUMN password_hash TEXT");
  return db;
}

let shared: DatabaseSync | null = null;

/** The app-wide database, opened on first use. */
export function getDb(): DatabaseSync {
  shared ??= openDb(process.env.DB_PATH ?? path.join(process.cwd(), ".data", "business-plan.db"));
  return shared;
}

const normalize = (email: string) => email.trim().toLowerCase();

/**
 * node:sqlite returns rows with a null prototype, which React refuses to pass
 * to client components. Copy them into plain objects.
 */
export const plain = <T>(row: unknown): T | null => (row ? ({ ...(row as object) } as T) : null);

/**
 * Registers a user, or returns null when the email already has an account.
 * A user from the BP-4 fake login (no password yet) is claimed instead.
 */
export function createUser(db: DatabaseSync, email: string, name: string, passwordHash: string): User | null {
  const row = db
    .prepare(
      `INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)
       ON CONFLICT (email) DO UPDATE SET name = excluded.name, password_hash = excluded.password_hash
         WHERE users.password_hash IS NULL
       RETURNING id, email, name`,
    )
    .get(normalize(email), name.trim() || null, passwordHash);
  return plain<User>(row);
}

/** The user with this email and their password hash, or null. */
export function findLogin(db: DatabaseSync, email: string): (User & { password_hash: string | null }) | null {
  const row = db.prepare("SELECT id, email, name, password_hash FROM users WHERE email = ?").get(normalize(email));
  return plain<User & { password_hash: string | null }>(row);
}

/** The user with this id, or null. */
export function getUser(db: DatabaseSync, id: number): User | null {
  return plain<User>(db.prepare("SELECT id, email, name FROM users WHERE id = ?").get(id));
}
