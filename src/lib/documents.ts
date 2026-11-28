import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { MAX_ANSWER, MAX_MESSAGE, type StoredMessage } from "./ai";
import { allBlankKeys, businessName, collectFields } from "./fields";
import { getPlan } from "./templates";
import type { Values } from "./types";

/**
 * Saved plans ("documents"), one row per plan a user starts. Every query is
 * scoped to the user, so nobody can read or change someone else's document.
 */

/** A saved conversation, as the browser sends it. */
export const SavedChat = z
  .array(
    z.object({
      role: z.enum(["user", "assistant"]),
      content: z.string().max(MAX_MESSAGE),
      filled: z.array(z.string().max(1000)).max(500).optional(),
      plan: z.string().max(100).optional(),
    }),
  )
  .max(1000);

/** Answers keyed by blank key, as the browser sends them. */
export const SavedAnswers = z.record(z.string().max(300), z.string().max(MAX_ANSWER));

export interface Document {
  id: number;
  templateId: string;
  title: string;
  answers: Values;
  chat: StoredMessage[];
  updatedAt: string;
}

export interface DocumentSummary {
  id: number;
  templateId: string;
  planTitle: string;
  title: string;
  filled: number;
  total: number;
  updatedAt: string;
}

type Row = { id: number; template_id: string; title: string; answers: string; chat: string; updated_at: string };

/** The document's title: the business name once entered, else the plan's title. */
export function documentTitle(templateId: string, answers: Values): string {
  const template = getPlan(templateId);
  if (!template) return "Untitled plan";
  return businessName(collectFields(template), answers) ?? template.title;
}

/** Starts a document for a plan, optionally carrying a conversation over. Returns its id, or null for an unknown plan. */
export function createDocument(db: DatabaseSync, userId: number, templateId: string, chat: StoredMessage[] = []): number | null {
  if (!getPlan(templateId)) return null;
  const row = db
    .prepare("INSERT INTO documents (user_id, template_id, title, chat) VALUES (?, ?, ?, ?) RETURNING id")
    .get(userId, templateId, documentTitle(templateId, {}), JSON.stringify(chat)) as { id: number };
  return row.id;
}

export function getDocument(db: DatabaseSync, userId: number, id: number): Document | null {
  const row = db
    .prepare("SELECT id, template_id, title, answers, chat, updated_at FROM documents WHERE id = ? AND user_id = ?")
    .get(id, userId) as Row | undefined;
  if (!row) return null;
  return { id: row.id, templateId: row.template_id, title: row.title, answers: JSON.parse(row.answers), chat: JSON.parse(row.chat), updatedAt: row.updated_at };
}

/** The user's documents, most recently edited first, with progress. */
export function listDocuments(db: DatabaseSync, userId: number): DocumentSummary[] {
  const rows = db
    .prepare("SELECT id, template_id, title, answers, updated_at FROM documents WHERE user_id = ? ORDER BY updated_at DESC, id DESC")
    .all(userId) as Omit<Row, "chat">[];
  return rows.flatMap((row) => {
    const template = getPlan(row.template_id);
    if (!template) return [];
    const answers = JSON.parse(row.answers) as Values;
    const keys = allBlankKeys(collectFields(template));
    return [{
      id: row.id,
      templateId: row.template_id,
      planTitle: template.title,
      title: row.title,
      filled: keys.filter((k) => answers[k]?.trim()).length,
      total: keys.length,
      updatedAt: row.updated_at,
    }];
  });
}

/** Saves a document's answers and chat, and refreshes its title. False if it isn't the user's. */
export function saveDocument(db: DatabaseSync, userId: number, id: number, answers: Values, chat: StoredMessage[]): boolean {
  const doc = db.prepare("SELECT template_id FROM documents WHERE id = ? AND user_id = ?").get(id, userId) as { template_id: string } | undefined;
  if (!doc) return false;
  db.prepare("UPDATE documents SET answers = ?, chat = ?, title = ?, updated_at = datetime('now') WHERE id = ?").run(
    JSON.stringify(answers),
    JSON.stringify(chat),
    documentTitle(doc.template_id, answers),
    id,
  );
  return true;
}

export function deleteDocument(db: DatabaseSync, userId: number, id: number): boolean {
  return db.prepare("DELETE FROM documents WHERE id = ? AND user_id = ?").run(id, userId).changes > 0;
}
