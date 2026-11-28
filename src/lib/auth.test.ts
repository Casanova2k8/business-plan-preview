import { describe, expect, it } from "vitest";
import { checkLogin, createSession, deleteSession, getSessionUser, hashPassword, verifyPassword } from "./auth";
import { createUser, openDb } from "./db";

describe("passwords", () => {
  it("verifies the right password and rejects others", () => {
    const stored = hashPassword("correct horse");
    expect(stored).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(verifyPassword("correct horse", stored)).toBe(true);
    expect(verifyPassword("wrong horse", stored)).toBe(false);
  });

  it("salts each hash", () => {
    expect(hashPassword("same")).not.toBe(hashPassword("same"));
  });

  it("checkLogin fails without a stored hash, even for the dummy's password", () => {
    expect(checkLogin("anything", null)).toBe(false);
    expect(checkLogin("right", hashPassword("right"))).toBe(true);
    expect(checkLogin("wrong", hashPassword("right"))).toBe(false);
  });

  it("rejects a missing or malformed hash", () => {
    expect(verifyPassword("x", null)).toBe(false);
    expect(verifyPassword("x", "plain")).toBe(false);
  });
});

describe("sessions", () => {
  it("finds the user for a live token and forgets it after sign-out", () => {
    const db = openDb(":memory:");
    const user = createUser(db, "jane@acme.com", "Jane", "hash")!;
    const token = createSession(db, user.id);
    expect(token).toMatch(/^[\w-]{43}$/);
    expect(getSessionUser(db, token)).toEqual(user);
    // Plain objects, so they can be passed to client components.
    expect(Object.getPrototypeOf(getSessionUser(db, token))).toBe(Object.prototype);
    deleteSession(db, token);
    expect(getSessionUser(db, token)).toBeNull();
  });

  it("ignores unknown and expired tokens", () => {
    const db = openDb(":memory:");
    const user = createUser(db, "jane@acme.com", "Jane", "hash")!;
    const token = createSession(db, user.id);
    db.prepare("UPDATE sessions SET expires_at = datetime('now', '-1 minute')").run();
    expect(getSessionUser(db, token)).toBeNull();
    expect(getSessionUser(db, "nope")).toBeNull();
  });

  it("prunes expired sessions when a new one starts", () => {
    const db = openDb(":memory:");
    const user = createUser(db, "jane@acme.com", "Jane", "hash")!;
    createSession(db, user.id);
    db.prepare("UPDATE sessions SET expires_at = datetime('now', '-1 minute')").run();
    createSession(db, user.id);
    expect(db.prepare("SELECT count(*) n FROM sessions").get()).toEqual({ n: 1 });
  });
});
