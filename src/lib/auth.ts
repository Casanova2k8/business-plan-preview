import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { plain, type User } from "./db";

/** Passwords are stored as `scrypt$<salt hex>$<hash hex>`. */
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${scryptSync(password, salt, 64).toString("hex")}`;
}

export function verifyPassword(password: string, stored: string | null): boolean {
  const [scheme, salt, hash] = stored?.split("$") ?? [];
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  return timingSafeEqual(scryptSync(password, Buffer.from(salt, "hex"), expected.length), expected);
}

export const SESSION_DAYS = 30;

/**
 * A real hash of a random password, checked when an email has no account (or
 * no password yet) so every failed sign-in takes as long as a wrong password.
 */
const DUMMY_HASH = hashPassword(randomBytes(16).toString("hex"));

/** Checks a password against a stored hash; does the same work when there is none. */
export function checkLogin(password: string, stored: string | null | undefined): boolean {
  const ok = verifyPassword(password, stored ?? DUMMY_HASH);
  return ok && Boolean(stored);
}

/** Starts a session and returns its random token (the cookie value). Expired sessions are pruned. */
export function createSession(db: DatabaseSync, userId: number): string {
  db.prepare("DELETE FROM sessions WHERE expires_at <= datetime('now')").run();
  const token = randomBytes(32).toString("base64url");
  db.prepare(`INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, datetime('now', '+${SESSION_DAYS} days'))`).run(token, userId);
  return token;
}

/** The user for a live session token, or null if it is unknown or expired. */
export function getSessionUser(db: DatabaseSync, token: string): User | null {
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > datetime('now')`,
    )
    .get(token);
  return plain<User>(row);
}

export function deleteSession(db: DatabaseSync, token: string) {
  db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
}
