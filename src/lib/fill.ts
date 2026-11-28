import type { Leaf, Values } from "./types";

/**
 * Leaf keys address one editable piece of text inside a template. Block ids
 * are already unique per template ("<section-id>.<n>"), so keys build on them.
 * They mirror the addressing scheme described in templates/README.md.
 */
export const leafKey = {
  block: (blockId: string) => blockId,
  item: (blockId: string, ...itemIds: string[]) => [blockId, ...itemIds].join("/"),
  cell: (blockId: string, row: number, col: number) => `${blockId}/r${row}c${col}`,
  answer: (blockId: string, n: number) => `${blockId}/a${n}`,
  line: (blockId: string, n: number) => `${blockId}/l${n}`,
};

/** A blank is the n-th `[...]` placeholder of a leaf (or the whole of an empty leaf). */
export const blankKey = (key: string, n: number) => `${key}#${n}`;

/** A run of inline text, ready to render as HTML or as a Word text run. */
export interface Run {
  text: string;
  bold?: boolean;
  italic?: boolean;
  href?: string;
  /** Set when this run is a blank the user fills in. */
  blank?: { key: string; hint: string; filled: boolean };
}

/**
 * Matches, in order of precedence: a Markdown link, a placeholder, bold and
 * italic markers, and plain text. Placeholders are `[...]` not followed by `(`,
 * the same rule the dataset uses for its `placeholders` arrays.
 */
const TOKEN = /\[([^[\]]*)\]\(([^)]*)\)|\[([^[\]]*)\]|\*\*|\*|[^[*]+|./g;

/** Placeholder hints in a piece of text, in order. */
export function placeholderHints(text: string): string[] {
  return [...text.matchAll(/\[([^[\]]*)\](?!\()/g)].map((m) => m[1].trim());
}

/** True when an editable leaf has no `[...]` and the whole text is the blank. */
export function isWholeLeafBlank(leaf: Leaf): boolean {
  return leaf.editable && placeholderHints(leaf.text).length === 0;
}

/**
 * Splits template text into styled runs, substituting the user's values into
 * blanks. Unfilled blanks keep their original `[hint]` text. Inline Markdown
 * (bold, italic, links) is resolved here so renderers never see raw syntax,
 * and user input is never parsed as Markdown.
 */
export function toRuns(leaf: Leaf, key: string | null, values: Values = {}): Run[] {
  const blank = (n: number, hint: string, original: string): Run => {
    const k = blankKey(key ?? "", n);
    const value = key ? values[k]?.trim() : "";
    return value
      ? { text: value, blank: { key: k, hint, filled: true } }
      : { text: original, blank: { key: k, hint, filled: false } };
  };

  if (key && isWholeLeafBlank(leaf)) return [blank(0, "", leaf.text)];

  const runs: Run[] = [];
  let bold = false;
  let italic = false;
  let n = 0;
  for (const m of leaf.text.matchAll(TOKEN)) {
    const [tok, linkText, href, hint] = m;
    const style = { ...(bold && { bold }), ...(italic && { italic }) };
    if (tok === "**") bold = !bold;
    else if (tok === "*") italic = !italic;
    else if (href !== undefined) runs.push({ text: linkText, href, ...style });
    else if (hint !== undefined) {
      runs.push(
        key && leaf.editable
          ? { ...blank(n++, hint.trim(), tok), ...style }
          : { text: tok, ...style },
      );
    } else runs.push({ text: tok, ...style });
  }
  return runs;
}

/** Plain text of a template string with Markdown markers removed (for labels). */
export function plainText(text: string): string {
  return toRuns({ text, editable: false }, null)
    .map((r) => r.text)
    .join("");
}
