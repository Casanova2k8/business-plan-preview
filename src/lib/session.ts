import { cookies } from "next/headers";
import { getSessionUser } from "./auth";
import { getDb, type User } from "./db";
import { SESSION_COOKIE } from "./login";

/** The signed-in user, or null when there is no live session. */
export async function getCurrentUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? getSessionUser(getDb(), token) : null;
}
