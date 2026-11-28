import { describe, expect, it } from "vitest";
import { checkTurn, choosePlanInstructions, fieldSpecs, fillPlanInstructions, MAX_ANSWER, MAX_MESSAGE, stateMessage } from "./ai";
import { getPlan, getPlanSummaries } from "./templates";

const plans = getPlanSummaries();
const onePage = getPlan("one-page")!;
const traditional = getPlan("traditional")!;

describe("fieldSpecs", () => {
  it("lists every blank once, with a readable label", () => {
    for (const plan of plans) {
      const specs = fieldSpecs(getPlan(plan.id)!);
      expect(new Set(specs.map((s) => s.key)).size).toBe(specs.length);
      expect(specs.every((s) => s.label.length > 0)).toBe(true);
    }
  });

  it("shows the sentence a blank sits in when a field has several", () => {
    const spec = fieldSpecs(traditional).find((s) => s.hint === "target customer")!;
    expect(spec.label).toContain('(in: "For [target customer] who');
  });
});

describe("instructions", () => {
  it("offers every plan when choosing", () => {
    const text = choosePlanInstructions(plans);
    for (const p of plans) expect(text).toContain(`${p.id}: ${p.title}`);
  });

  it("lists every blank key of the plan being filled", () => {
    const text = fillPlanInstructions(onePage);
    for (const s of fieldSpecs(onePage)) expect(text).toContain(s.key);
  });

  it("reports only filled answers in the state message", () => {
    const [first, second] = fieldSpecs(onePage);
    expect(stateMessage(onePage, {})).toBe("Current answers: none yet.");
    const text = stateMessage(onePage, { [first.key]: "Acme", [second.key]: "  " });
    expect(text).toContain(`${first.key}: Acme`);
    expect(text).not.toContain(second.key);
  });
});

describe("checkTurn", () => {
  const turn = { reply: "Hi", template_id: null, field_updates: [], complete: false };

  it("accepts a known plan id while choosing, and drops an unknown one", () => {
    expect(checkTurn({ ...turn, template_id: "lean-canvas" }, plans, null).templateId).toBe("lean-canvas");
    expect(checkTurn({ ...turn, template_id: "made-up" }, plans, null).templateId).toBeNull();
  });

  it("ignores field updates and completion until a plan is chosen", () => {
    const key = fieldSpecs(onePage)[0].key;
    const result = checkTurn({ ...turn, field_updates: [{ key, value: "Acme" }], complete: true }, plans, null);
    expect(result).toEqual({ reply: "Hi", templateId: null, updates: {}, complete: false });
  });

  it("keeps updates for real blanks only, trimmed and non-empty", () => {
    const [a, b] = fieldSpecs(onePage);
    const result = checkTurn(
      { ...turn, field_updates: [{ key: a.key, value: " Acme " }, { key: b.key, value: "  " }, { key: "nope#0", value: "x" }] },
      plans,
      onePage,
    );
    expect(result.updates).toEqual({ [a.key]: "Acme" });
    expect(result.templateId).toBe("one-page");
  });

  it("trims replies and answers to what a document can store", () => {
    const key = fieldSpecs(onePage)[0].key;
    const result = checkTurn({ ...turn, reply: "r".repeat(5000), field_updates: [{ key, value: "v".repeat(20_000) }] }, plans, onePage);
    expect(result.reply).toHaveLength(MAX_MESSAGE);
    expect(result.updates[key]).toHaveLength(MAX_ANSWER);
  });
});
