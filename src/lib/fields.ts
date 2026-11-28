import { blankKey, isWholeLeafBlank, leafKey, placeholderHints, plainText } from "./fill";
import type { Leaf, ListItem, Template, Values } from "./types";

export interface Blank {
  key: string;
  hint: string;
}

/** One form field: an editable leaf and the blanks inside it. */
export interface Field {
  key: string;
  label: string;
  /** Sub-heading the field sits under, if any. */
  context?: string;
  /** The template text, shown when a leaf holds several blanks. */
  template?: string;
  blanks: Blank[];
  /** True when the blank is the whole answer (prose), not a short inline value. */
  multiline: boolean;
}

export interface FormSection {
  id: string;
  title: string;
  condition: string | null;
  fields: Field[];
}

function blanksOf(leaf: Leaf, key: string): Blank[] {
  if (isWholeLeafBlank(leaf)) return [{ key: blankKey(key, 0), hint: "" }];
  return placeholderHints(leaf.text).map((hint, n) => ({ key: blankKey(key, n), hint }));
}

/** True when the leaf is nothing but a single blank, e.g. `[Your answer]`. */
function isSoleBlank(leaf: Leaf): boolean {
  return isWholeLeafBlank(leaf) || /^\[[^[\]]*\]$/.test(leaf.text.trim());
}

/**
 * Lists every fillable blank in a template, grouped by section, with a
 * human-readable label derived from the surrounding template text.
 */
export function collectFields(template: Template): FormSection[] {
  return template.sections
    .map((section) => {
      const fields: Field[] = [];
      let context: string | undefined;

      /** `prose`: the block expects a written answer rather than a short value. */
      const add = (leaf: Leaf, key: string, label: string, prose: boolean) => {
        if (!leaf.editable) return;
        const blanks = blanksOf(leaf, key);
        fields.push({
          key,
          label: plainText(label).trim() || "Your answer",
          context,
          template: blanks.length > 1 ? plainText(leaf.text) : undefined,
          blanks,
          multiline: prose && isSoleBlank(leaf),
        });
      };

      const addItems = (blockId: string, items: ListItem[], path: string[], parent?: string) => {
        for (const item of items) {
          const label = [parent, item.label].filter(Boolean).join(" › ");
          const hint = placeholderHints(item.text)[0];
          add(item, leafKey.item(blockId, ...path, item.id), label || hint || "", false);
          if (item.children) {
            addItems(blockId, item.children, [...path, item.id], label || plainText(item.text));
          }
        }
      };

      for (const block of section.blocks) {
        switch (block.type) {
          case "heading":
            context = plainText(block.text);
            break;
          case "paragraph":
          case "diagram":
            add(block, leafKey.block(block.id), context ?? section.title, true);
            break;
          case "prompt":
            block.answer.forEach((leaf, n) => add(leaf, leafKey.answer(block.id, n), block.question, true));
            break;
          case "quote":
            block.lines.forEach((leaf, n) => add(leaf, leafKey.line(block.id, n), context ?? section.title, false));
            break;
          case "list":
            addItems(block.id, block.items, []);
            break;
          case "table":
            block.rows.forEach((row, r) =>
              row.forEach((cell, c) => {
                // Label a cell by the nearest fixed cell to its left (the row
                // header), adding the column when the row has several blanks;
                // with no row header, use the column and row number.
                const header = row.slice(0, c).findLast((h) => !h.editable && h.text.trim());
                const column = block.columns[c] ?? "";
                const several = row.filter((h) => h.editable).length > 1;
                const label = header
                  ? several ? `${plainText(header.text)} — ${column}` : plainText(header.text)
                  : `${column} (row ${r + 1})`;
                add(cell, leafKey.cell(block.id, r, c), label, !several);
              }),
            );
            break;
        }
      }
      return { id: section.id, title: section.title, condition: section.condition, fields: numberRepeats(fields) };
    })
    .filter((s) => s.fields.length > 0);
}

/** Appends " (1)", " (2)"… to labels that repeat within a section. */
function numberRepeats(fields: Field[]): Field[] {
  const total = new Map<string, number>();
  for (const f of fields) total.set(f.label, (total.get(f.label) ?? 0) + 1);
  const seen = new Map<string, number>();
  return fields.map((f) => {
    if (total.get(f.label)! < 2) return f;
    const n = (seen.get(f.label) ?? 0) + 1;
    seen.set(f.label, n);
    return { ...f, label: `${f.label} (${n})` };
  });
}

/** List item ids that hold the business's name, across the plan templates. */
const NAME_ITEM_IDS = ["business-name", "store-brand-name", "organization-name", "legal-name-and-trade-name"];

/** The business (or store, or organisation) name the user entered, if any. */
export function businessName(sections: FormSection[], values: Values): string | undefined {
  const nameField = sections
    .flatMap((s) => s.fields)
    .find((f) => NAME_ITEM_IDS.some((id) => f.key.endsWith(`/${id}`)));
  return nameField?.blanks.map((b) => values[b.key]?.trim()).find(Boolean);
}

/**
 * File name for the downloaded plan: the business name the user entered, if
 * any, else the template id. Reduced to safe, lower-case file name characters.
 */
export function downloadName(templateId: string, sections: FormSection[], values: Values): string {
  const slug = (businessName(sections, values) ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${slug || templateId}-business-plan.docx`;
}

/** Every blank key in a template, for progress counting. */
export function allBlankKeys(sections: FormSection[]): string[] {
  return sections.flatMap((s) => s.fields.flatMap((f) => f.blanks.map((b) => b.key)));
}
