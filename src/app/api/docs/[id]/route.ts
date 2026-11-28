import { z } from "zod";
import { getDb } from "@/lib/db";
import { SavedAnswers, SavedChat, saveDocument } from "@/lib/documents";
import { getCurrentUser } from "@/lib/session";

const Body = z.object({ answers: SavedAnswers, chat: SavedChat });

/**
 * Autosave for the editor. A route rather than a server action so the browser
 * can send the last save with `keepalive` while the page is closing.
 */
export async function PUT(request: Request, { params }: RouteContext<"/api/docs/[id]">) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const id = Number((await params).id);
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!Number.isInteger(id) || !body.success) return Response.json({ error: "Bad save request." }, { status: 400 });
  if (!saveDocument(getDb(), user.id, id, body.data.answers, body.data.chat)) return Response.json({ error: "Not found." }, { status: 404 });
  return Response.json({ ok: true });
}
