import type OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { ChatTurn, checkTurn, choosePlanInstructions, DEFAULT_MODEL, fillPlanInstructions, MAX_MESSAGE, stateMessage, type ChatResult } from "./ai";
import { getPlan, getPlanSummaries } from "./templates";

/** The body the browser posts to /api/chat. */
export const ChatRequest = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(MAX_MESSAGE) }))
    .min(1)
    .max(200),
  templateId: z.string().nullable(),
  values: z.record(z.string(), z.string()),
});
export type ChatRequest = z.infer<typeof ChatRequest>;

/** Runs one chat turn with OpenAI and returns the checked reply. */
export async function runChat(client: Pick<OpenAI, "responses">, request: ChatRequest): Promise<ChatResult> {
  const plans = getPlanSummaries();
  const template = request.templateId ? getPlan(request.templateId) : null;

  const response = await client.responses.parse({
    model: process.env.OPENAI_MODEL || DEFAULT_MODEL,
    reasoning: { effort: "low" },
    instructions: template ? fillPlanInstructions(template) : choosePlanInstructions(plans),
    input: [
      ...request.messages,
      ...(template ? [{ role: "developer" as const, content: stateMessage(template, request.values) }] : []),
    ],
    text: { format: zodTextFormat(ChatTurn, "chat_turn") },
  });

  if (!response.output_parsed) throw new Error("The model returned no usable reply (refusal or cut off).");
  return checkTurn(response.output_parsed, plans, template);
}
