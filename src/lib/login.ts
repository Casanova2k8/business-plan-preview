/** Sign-up and sign-in form parsing, shared by the server actions and tests. */

export const SESSION_COOKIE = "bp_session";
export const MIN_PASSWORD = 8;
/** Keeps password hashing cheap; far longer than any real password. */
export const MAX_PASSWORD = 200;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** What a sign-up or sign-in form shows after a failed attempt. */
export type FormState = { error?: string; fields?: { name?: string; email?: string } };

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

export type SignUp = { name: string; email: string; password: string };

/** Reads the sign-up form, or returns the first problem to show the user. */
export function parseSignUp(form: FormData): SignUp | { error: string } {
  const name = text(form, "name").trim();
  const email = text(form, "email").trim();
  const password = text(form, "password");
  if (!name) return { error: "Please enter your name." };
  if (!EMAIL.test(email)) return { error: "Please enter a valid email address." };
  if (password.length < MIN_PASSWORD) return { error: `Your password needs at least ${MIN_PASSWORD} characters.` };
  if (password.length > MAX_PASSWORD) return { error: `Your password can be at most ${MAX_PASSWORD} characters.` };
  if (password !== text(form, "confirm")) return { error: "The two passwords don't match." };
  return { name, email, password };
}

/** Reads the sign-in form, or returns null when a field is empty. */
export function parseSignIn(form: FormData): { email: string; password: string } | null {
  const email = text(form, "email").trim();
  const password = text(form, "password");
  return email && password && password.length <= MAX_PASSWORD ? { email, password } : null;
}

/**
 * Options for the session cookie. Set SECURE_COOKIES=true when the site is served
 * over HTTPS (for example on Render); leave it unset for plain-HTTP localhost.
 */
export function sessionCookieOptions(env: Record<string, string | undefined> = process.env) {
  return { httpOnly: true, sameSite: "lax" as const, secure: env.SECURE_COOKIES === "true" };
}
