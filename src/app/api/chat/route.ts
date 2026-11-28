import OpenAI from "openai";
import { runChat, ChatRequest } from "@/lib/chat";
import { getCurrentUser } from "@/lib/session";

/** One AI chat turn. Signed-in users only, so the API key isn't open to anyone who finds the URL. */
export async function POST(request: Request) {
  if (!(await getCurrentUser())) return Response.json({ error: "Please sign in again." }, { status: 401 });

  const body = ChatRequest.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Bad chat request." }, { status: 400 });

  try {
    return Response.json(await runChat(new OpenAI(), body.data));
  } catch (e) {
    console.error("chat failed", e);
    return Response.json({ error: "The assistant couldn't answer just now. Please try again." }, { status: 502 });
  }
}
