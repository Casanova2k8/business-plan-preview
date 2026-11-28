import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { createUser, findLogin, getUser, openDb } from "./db";

describe("users", () => {
  it("registers a user and finds them by id and email", () => {
    const db = openDb(":memory:");
    const user = createUser(db, "Jane@Acme.com ", "Jane", "hash")!;
    expect(user).toEqual({ id: expect.any(Number), email: "jane@acme.com", name: "Jane" });
    expect(getUser(db, user.id)).toEqual(user);
    expect(Object.getPrototypeOf(getUser(db, user.id))).toBe(Object.prototype);
    expect(Object.getPrototypeOf(user)).toBe(Object.prototype);
    expect(findLogin(db, "JANE@acme.com")).toEqual({ ...user, password_hash: "hash" });
  });

  it("refuses a second account for the same email", () => {
    const db = openDb(":memory:");
    createUser(db, "jane@acme.com", "Jane", "hash");
    expect(createUser(db, "JANE@acme.com", "Other", "hash2")).toBeNull();
    expect(findLogin(db, "jane@acme.com")?.password_hash).toBe("hash");
  });

  it("lets a user from the old passwordless login claim their email", () => {
    const db = openDb(":memory:");
    db.prepare("INSERT INTO users (email, name) VALUES ('jane@acme.com', NULL)").run();
    expect(createUser(db, "jane@acme.com", "Jane", "hash")).toMatchObject({ email: "jane@acme.com", name: "Jane" });
  });

  it("returns null for unknown users", () => {
    const db = openDb(":memory:");
    expect(getUser(db, 999)).toBeNull();
    expect(findLogin(db, "nobody@acme.com")).toBeNull();
  });

  it("adds the password column to a database from BP-4", () => {
    const file = `${process.env.TEMP ?? "/tmp"}/bp-old-${process.pid}-${Date.now()}.db`;
    const old = new DatabaseSync(file);
    old.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))");
    old.close();
    const db = openDb(file);
    expect(createUser(db, "a@b.co", "A", "hash")).toMatchObject({ email: "a@b.co" });
    db.close();
    fs.rmSync(file);
  });
});
