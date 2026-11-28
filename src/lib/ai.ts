import { z } from "zod";
import { collectFields } from "./fields";
import type { Template, TemplateSummary, Values } from "./types";

/**
 * The AI side of the chat: prompts, the structured reply schema, and checks
 * that keep the model's reply to plan ids and field keys that really exist.
 * Pure functions only; the OpenAI call lives in the /api/chat route.
 */

export const DEFAULT_MODEL = "gpt-5.5";

/** Longest chat message and longest answer stored with a document. */
export const MAX_MESSAGE = 4000;
export const MAX_ANSWER = 10_000;

export type ChatMessage = { role: "user" | "assistant"; content: string };

/**
 * A chat bubble as saved with a document. `filled` lists the labels of blanks
 * the AI filled on that turn; `plan` is the plan id agreed on the home page.
 */
export type StoredMessage = ChatMessage & { filled?: string[]; plan?: string };

/** What the model must return on every turn (OpenAI structured outputs). */
export const ChatTurn = z.object({
  reply: z.string().describe("Message shown to the user. Ask one or two questions at a time."),
  template_id: z.string().nullable().describe("The plan the user is writing, or null while still deciding."),
  field_updates: z
    .array(z.object({ key: z.string(), value: z.string() }))
    .describe("Blanks to fill from what the user just said. Use exact keys from the field list."),
  complete: z.boolean().describe("True when every blank in the plan has a value."),
});
export type ChatTurn = z.infer<typeof ChatTurn>;

/** The checked reply sent to the browser. */
export interface ChatResult {
  reply: string;
  templateId: string | null;
  updates: Values;
  complete: boolean;
}

/** One fillable blank, described for the model. */
export interface FieldSpec {
  key: string;
  label: string;
  hint: string;
}

/** Every blank in a template with a readable label: "Section › Heading › Field (template text)". */
export function fieldSpecs(template: Template): FieldSpec[] {
  return collectFields(template).flatMap((section) =>
    section.fields.flatMap((field) => {
      const where = [section.title, field.context !== field.label ? field.context : undefined, field.label]
        .filter(Boolean)
        .join(" › ");
      const label = field.template ? `${where} (in: "${field.template}")` : where;
      return field.blanks.map((blank) => ({ key: blank.key, label, hint: blank.hint }));
    }),
  );
}

const RULES = `You help a small-business owner write a business plan by chatting with them.
Be warm, plain-spoken and brief. Ask one or two questions at a time, never a long list.
Never invent facts about their business: only fill a blank with what the user told you, lightly tidied into plan-ready wording.
If an answer is vague, ask a follow-up before filling the blank.`;

/** Instructions for choosing a plan. Stable across turns so they cache well. */
export function choosePlanInstructions(plans: TemplateSummary[]): string {
  const list = plans.map((p) => `- ${p.id}: ${p.title}. Best for: ${p.best_for}.`).join("\n");
  return `${RULES}

Right now the user has not picked a plan. Ask about their business, its stage and what the plan is for, then recommend ONE of these plans and say why:
${list}

When the user agrees to a plan, set template_id to its id and tell them you'll open it. Until then template_id is null.
field_updates is always empty at this stage, and complete is false.`;
}

/** Instructions for filling one plan. Stable across turns so they cache well. */
export function fillPlanInstructions(template: Template): string {
  const fields = fieldSpecs(template)
    .map((f) => `- ${f.key} | ${f.label}${f.hint && f.hint !== "Your answer" ? ` | hint: ${f.hint}` : ""}`)
    .join("\n");
  return `${RULES}

The user is writing the "${template.title}" (template_id "${template.id}"). ${template.description}
Work through the plan roughly in order. Start by asking about the business as a whole, then ask about the blanks that are still empty.
Whenever the user's answer covers one or more blanks, put them in field_updates using the exact keys below (several at once is fine).
To change an answer, send the same key with the new value. Always set template_id to "${template.id}".
Set complete to true only when every blank has a value.

Blanks (key | where it is | hint):
${fields}`;
}

/** The current answers, sent after the conversation so the model knows what is filled. */
export function stateMessage(template: Template, values: Values): string {
  const filled = fieldSpecs(template).filter((f) => values[f.key]?.trim());
  if (!filled.length) return "Current answers: none yet.";
  return `Current answers (${filled.length} filled):\n${filled.map((f) => `- ${f.key}: ${values[f.key]}`).join("\n")}`;
}

/**
 * Turns the model's reply into what the browser may apply: unknown plan ids
 * become null, and only updates for blanks in the chosen plan are kept.
 */
export function checkTurn(turn: ChatTurn, plans: TemplateSummary[], template: Template | null): ChatResult {
  const planIds = new Set(plans.map((p) => p.id));
  const templateId = template?.id ?? (turn.template_id && planIds.has(turn.template_id) ? turn.template_id : null);
  const keys = new Set(template ? fieldSpecs(template).map((f) => f.key) : []);
  const updates: Values = {};
  for (const { key, value } of turn.field_updates) {
    if (keys.has(key) && value.trim()) updates[key] = value.trim().slice(0, MAX_ANSWER);
  }
  // Trimmed to what a document can store, so one long reply never blocks saving.
  return { reply: turn.reply.slice(0, MAX_MESSAGE), templateId, updates, complete: Boolean(template) && turn.complete };
}
