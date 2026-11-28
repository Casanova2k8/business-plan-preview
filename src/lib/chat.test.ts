import { describe, expect, it, vi } from "vitest";
import { fieldSpecs } from "./ai";
import { runChat } from "./chat";
import { getPlan } from "./templates";

/** A stand-in OpenAI client whose `responses.parse` returns `parsed`. */
function fakeClient(parsed: unknown) {
  const parse = vi.fn().mockResolvedValue({ output_parsed: parsed });
  return { client: { responses: { parse } } as never, parse };
}

const key = fieldSpecs(getPlan("one-page")!)[0].key;

describe("runChat", () => {
  it("sends plan-choosing instructions and no state before a plan is chosen", async () => {
    const { client, parse } = fakeClient({ reply: "Try Lean Canvas", template_id: "lean-canvas", field_updates: [], complete: false });
    const result = await runChat(client, { messages: [{ role: "user", content: "I have an app idea" }], templateId: null, values: {} });

    expect(result).toEqual({ reply: "Try Lean Canvas", templateId: "lean-canvas", updates: {}, complete: false });
    const body = parse.mock.calls[0][0];
    expect(body.instructions).toContain("has not picked a plan");
    expect(body.input).toEqual([{ role: "user", content: "I have an app idea" }]);
    expect(body.text.format.type).toBe("json_schema");
  });

  it("sends the plan's blanks and current answers once a plan is chosen", async () => {
    const { client, parse } = fakeClient({ reply: "Got it", template_id: "one-page", field_updates: [{ key, value: "Acme" }], complete: false });
    const result = await runChat(client, { messages: [{ role: "user", content: "It's called Acme" }], templateId: "one-page", values: {} });

    expect(result.updates).toEqual({ [key]: "Acme" });
    const body = parse.mock.calls[0][0];
    expect(body.instructions).toContain(key);
    expect(body.input.at(-1)).toEqual({ role: "developer", content: "Current answers: none yet." });
  });

  it("fails when the model gives no parsed reply", async () => {
    const { client } = fakeClient(null);
    await expect(runChat(client, { messages: [{ role: "user", content: "hi" }], templateId: null, values: {} })).rejects.toThrow();
  });
});

describe.skipIf(!process.env.OPENAI_API_KEY)("runChat with the real OpenAI API", () => {
  it("fills a blank from a plain answer", async () => {
    const OpenAI = (await import("openai")).default;
    const result = await runChat(new OpenAI(), {
      messages: [
        { role: "assistant", content: "Let's start your One-Page Business Plan. What is your business called?" },
        { role: "user", content: "It's called Maple Street Bakery." },
      ],
      templateId: "one-page",
      values: {},
    });
    expect(Object.values(result.updates).join(" ")).toMatch(/Maple Street Bakery/i);
  }, 120_000);
});
