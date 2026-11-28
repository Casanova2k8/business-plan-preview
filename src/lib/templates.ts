import type { Guidance, Template, TemplateIndex } from "./types";

// The template dataset, copied from ../templates by scripts/sync-templates.mjs
// (run automatically before dev, build and test). Imported as modules so the
// data is bundled at build time, with no dependence on the working directory.
import indexJson from "../data/templates/index.json";
import guidanceJson from "../data/templates/guidance.json";
import onePage from "../data/templates/one-page.json";
import leanCanvas from "../data/templates/lean-canvas.json";
import traditional from "../data/templates/traditional.json";
import smallService from "../data/templates/small-service.json";
import ecommerce from "../data/templates/ecommerce.json";
import nonprofit from "../data/templates/nonprofit.json";

/** Plan templates by file name, as listed in index.json. */
const PLAN_FILES: Record<string, unknown> = {
  "one-page.json": onePage,
  "lean-canvas.json": leanCanvas,
  "traditional.json": traditional,
  "small-service.json": smallService,
  "ecommerce.json": ecommerce,
  "nonprofit.json": nonprofit,
};

export function getIndex(): TemplateIndex {
  return indexJson as TemplateIndex;
}

/** Plan templates only; the financial appendix is out of scope for now. */
export function getPlanSummaries() {
  return getIndex().templates.filter((t) => t.kind === "plan" && t.file in PLAN_FILES);
}

/** Returns the plan template with this id, or null if there is none. */
export function getPlan(id: string): Template | null {
  const summary = getPlanSummaries().find((t) => t.id === id);
  return summary ? (PLAN_FILES[summary.file] as Template) : null;
}

export function getGuidance(): Guidance {
  return guidanceJson as Guidance;
}
