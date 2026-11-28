import fs from "node:fs";
import path from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { buildDocx } from "./docx";
import { allBlankKeys, collectFields } from "./fields";
import type { Template, TemplateIndex, Values } from "./types";

const DIR = path.join(__dirname, "..", "data", "templates");
const read = <T>(f: string): T => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf-8"));
const plans = read<TemplateIndex>("index.json")
  .templates.filter((t) => t.kind === "plan")
  .map((t) => read<Template>(t.file));

async function documentXml(plan: Template, values: Values): Promise<string> {
  const blob = await buildDocx(plan, values, "Not advice.");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  expect(String.fromCharCode(bytes[0], bytes[1])).toBe("PK"); // a zip container
  return strFromU8(unzipSync(bytes)["word/document.xml"]);
}

const escapeXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/'/g, "&apos;");

describe.each(plans.map((p) => [p.id, p] as const))("buildDocx %s", (_id, plan) => {
  const keys = allBlankKeys(collectFields(plan));

  it("escapes special characters and keeps multi-line answers", async () => {
    const xml = await documentXml(plan, { [keys[0]]: "Acme & Sons <Ltd>", [keys[1]]: "line one\nline two" });
    expect(xml).toContain("Acme &amp; Sons &lt;Ltd&gt;");
    expect(xml).toContain("line two");
    expect(xml).toContain(escapeXml(plan.title));
  });

  it("marks the document as a draft subject to review", async () => {
    expect(await documentXml(plan, {})).toContain("DRAFT – SUBJECT TO REVIEW");
  });

  it("includes every answer of a fully filled plan, with nothing highlighted", async () => {
    const values = Object.fromEntries(keys.map((k, i) => [k, `answer-${i}`]));
    const xml = await documentXml(plan, values);
    for (let i = 0; i < keys.length; i++) expect(xml).toContain(`>answer-${i}<`);
    expect(xml).not.toContain("w:highlight");
  });

  it("highlights unfilled blanks", async () => {
    expect(await documentXml(plan, {})).toContain('w:highlight w:val="yellow"');
  });
});
