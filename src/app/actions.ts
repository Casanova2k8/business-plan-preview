"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { checkLogin, createSession, deleteSession, hashPassword, SESSION_DAYS } from "@/lib/auth";
import { createUser, findLogin, getDb } from "@/lib/db";
import { parseSignIn, parseSignUp, SESSION_COOKIE, type FormState } from "@/lib/login";

async function startSession(userId: number) {
  // No `secure` flag on purpose: the container serves plain HTTP on localhost. Add it once the app runs behind HTTPS.
  (await cookies()).set(SESSION_COOKIE, createSession(getDb(), userId), {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * SESSION_DAYS,
  });
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const input = parseSignUp(form);
  const fields = { name: String(form.get("name") ?? ""), email: String(form.get("email") ?? "") };
  if ("error" in input) return { error: input.error, fields };
  const user = createUser(getDb(), input.email, input.name, hashPassword(input.password));
  if (!user) return { error: "An account with this email already exists. Sign in instead.", fields };
  await startSession(user.id);
  redirect("/");
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const input = parseSignIn(form);
  const fields = { email: String(form.get("email") ?? "") };
  const user = input && findLogin(getDb(), input.email);
  // One message, and the same password-hashing work, for every failure, so the form doesn't reveal which emails have accounts.
  const ok = input !== null && checkLogin(input.password, user?.password_hash);
  if (!ok || !user) return { error: "That email and password don't match an account.", fields };
  await startSession(user.id);
  redirect("/");
}

export async function signOut() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) deleteSession(getDb(), token);
  store.delete(SESSION_COOKIE);
  redirect("/login");
}
