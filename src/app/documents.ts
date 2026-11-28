"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { createDocument, deleteDocument, SavedChat } from "@/lib/documents";
import { getCurrentUser } from "@/lib/session";

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Starts a new document for a plan (carrying over the home-page chat, if any) and opens it. */
export async function startDocument(templateId: string, chat: unknown = []) {
  const user = await requireUser();
  const parsed = SavedChat.safeParse(chat);
  const id = createDocument(getDb(), user.id, templateId, parsed.success ? parsed.data : []);
  redirect(id ? `/docs/${id}` : "/");
}

export async function deleteDocumentAction(id: number) {
  const user = await requireUser();
  deleteDocument(getDb(), user.id, id);
  redirect("/");
}
