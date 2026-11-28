import { describe, expect, it } from "vitest";
import { parseSignIn, parseSignUp, sessionCookieOptions } from "./login";

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  Object.entries(fields).forEach(([k, v]) => f.set(k, v));
  return f;
};

const good = { name: " Jane ", email: " jane@acme.com ", password: "longenough", confirm: "longenough" };

describe("parseSignUp", () => {
  it("accepts a complete form", () => {
    expect(parseSignUp(form(good))).toEqual({ name: "Jane", email: "jane@acme.com", password: "longenough" });
  });

  it("explains the first problem", () => {
    expect(parseSignUp(form({ ...good, name: " " }))).toEqual({ error: "Please enter your name." });
    expect(parseSignUp(form({ ...good, email: "jane@acme" }))).toEqual({ error: "Please enter a valid email address." });
    expect(parseSignUp(form({ ...good, password: "short", confirm: "short" }))).toEqual({ error: "Your password needs at least 8 characters." });
    expect(parseSignUp(form({ ...good, confirm: "different1" }))).toEqual({ error: "The two passwords don't match." });
    const long = "x".repeat(201);
    expect(parseSignUp(form({ ...good, password: long, confirm: long }))).toEqual({ error: "Your password can be at most 200 characters." });
  });
});

describe("parseSignIn", () => {
  it("needs both fields", () => {
    expect(parseSignIn(form({ email: " jane@acme.com ", password: "pw" }))).toEqual({ email: "jane@acme.com", password: "pw" });
    expect(parseSignIn(form({ email: "jane@acme.com" }))).toBeNull();
    expect(parseSignIn(form({ email: "jane@acme.com", password: "x".repeat(201) }))).toBeNull();
  });
});

describe("sessionCookieOptions", () => {
  it("is not secure by default, so plain-HTTP localhost works", () => {
    expect(sessionCookieOptions({}).secure).toBe(false);
  });

  it("is secure when SECURE_COOKIES is true", () => {
    expect(sessionCookieOptions({ SECURE_COOKIES: "true" })).toMatchObject({ secure: true, httpOnly: true, sameSite: "lax" });
  });
});
