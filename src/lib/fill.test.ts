import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { allBlankKeys, collectFields, downloadName } from "./fields";
import { placeholderHints, plainText, toRuns } from "./fill";
import type { Leaf, Template, TemplateIndex } from "./types";

const DIR = path.join(__dirname, "..", "data", "templates");
const read = <T>(f: string): T => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf-8"));
const plans = read<TemplateIndex>("index.json")
  .templates.filter((t) => t.kind === "plan")
  .map((t) => read<Template>(t.file));

/** Every object with a string `text` in a template. */
function leaves(node: unknown, out: Leaf[] = []): Leaf[] {
  if (Array.isArray(node)) node.forEach((n) => leaves(n, out));
  else if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    if (typeof o.text === "string" && typeof o.editable === "boolean") out.push(o as unknown as Leaf);
    Object.values(o).forEach((v) => leaves(v, out));
  }
  return out;
}

describe("toRuns", () => {
  const leaf = (text: string): Leaf => ({ text, editable: true });

  it("substitutes values and keeps prefixes and suffixes", () => {
    const runs = toRuns(leaf("$[ ] per [unit]"), "k", { "k#0": "40", "k#1": "hour" });
    expect(runs.map((r) => r.text).join("")).toBe("$40 per hour");
    expect(runs.filter((r) => r.blank?.filled)).toHaveLength(2);
  });

  it("keeps unfilled blanks as their original text", () => {
    const runs = toRuns(leaf("For [target customer] who [need]"), "k", { "k#1": "  " });
    expect(runs.map((r) => r.text).join("")).toBe("For [target customer] who [need]");
    expect(runs.filter((r) => r.blank && !r.blank.filled)).toHaveLength(2);
  });

  it("treats an empty editable leaf as a single blank", () => {
    expect(toRuns(leaf(""), "k", { "k#0": "Hi" })).toEqual([
      { text: "Hi", blank: { key: "k#0", hint: "", filled: true } },
    ]);
  });

  it("parses bold, italic and links without treating links as blanks", () => {
    const runs = toRuns(leaf("**Bold [x]** *it* [site](https://e.com)"), "k", { "k#0": "**v**" });
    expect(runs).toContainEqual({ text: "**v**", bold: true, blank: { key: "k#0", hint: "x", filled: true } });
    expect(runs).toContainEqual({ text: "it", italic: true });
    expect(runs).toContainEqual({ text: "site", href: "https://e.com" });
  });

  it("strips Markdown for labels", () => {
    expect(plainText("**Problem** – Top *1–3* problems")).toBe("Problem – Top 1–3 problems");
  });
});

describe.each(plans.map((p) => [p.id, p] as const))("template %s", (_id, plan) => {
  it("detects the same placeholders as the dataset", () => {
    for (const l of leaves(plan)) {
      expect(placeholderHints(l.text)).toEqual((l.placeholders ?? []).map((h) => h.trim()));
    }
  });

  it("gives every editable leaf a form field with unique blank keys", () => {
    const sections = collectFields(plan);
    const keys = allBlankKeys(sections);
    expect(new Set(keys).size).toBe(keys.length);
    const fields = sections.flatMap((s) => s.fields);
    expect(fields).toHaveLength(leaves(plan).filter((l) => l.editable).length);
    for (const f of fields) expect(f.label).not.toBe("");
  });
});

describe("downloadName", () => {
  const plan = (id: string) => plans.find((p) => p.id === id)!;

  it.each([
    ["one-page", "details.1/business-name#0"],
    ["small-service", "about-my-business.1/business-name#0"],
    ["ecommerce", "business-overview.1/store-brand-name#0"],
    ["nonprofit", "organization-overview.1/organization-name#0"],
    ["traditional", "company-description.1/legal-name-and-trade-name#0"],
  ])("uses the business name entered in %s", (id, key) => {
    const sections = collectFields(plan(id));
    expect(allBlankKeys(sections)).toContain(key);
    expect(downloadName(id, sections, { [key]: "  Café Ünïcode & Co. " })).toBe("cafe-unicode-co-business-plan.docx");
  });

  it("falls back to the template id", () => {
    expect(downloadName("lean-canvas", collectFields(plan("lean-canvas")), {})).toBe("lean-canvas-business-plan.docx");
    expect(downloadName("one-page", collectFields(plan("one-page")), { "details.1/business-name#0": "!!!" })).toBe(
      "one-page-business-plan.docx",
    );
  });
});
