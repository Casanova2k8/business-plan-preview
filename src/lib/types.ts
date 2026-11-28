/**
 * Types for the template dataset in `../templates/` (schema_version 1).
 * See templates/README.md for the full format description.
 */

/** A piece of template text. Editable leaves hold `[...]` placeholders. */
export interface Leaf {
  text: string;
  editable: boolean;
  placeholders?: string[];
}

export interface ListItem extends Leaf {
  id: string;
  label?: string;
  operator?: string;
  checked?: boolean;
  children?: ListItem[];
}

export type Block =
  | { id: string; type: "heading"; text: string }
  | { id: string; type: "note"; text: string }
  | ({ id: string; type: "paragraph" } & Leaf)
  | ({ id: string; type: "diagram" } & Leaf)
  | { id: string; type: "prompt"; question: string; answer: Leaf[] }
  | { id: string; type: "quote"; lines: Leaf[] }
  | {
      id: string;
      type: "list";
      style: "bullet" | "ordered" | "checklist" | "fields";
      items: ListItem[];
    }
  | { id: string; type: "table"; columns: string[]; rows: Leaf[][] };

export interface Section {
  id: string;
  number: string | null;
  title: string;
  condition: string | null;
  blocks: Block[];
}

export interface Template {
  schema_version: number;
  id: string;
  number: string | null;
  title: string;
  kind: "plan" | "appendix";
  best_for: string;
  length: string | null;
  time_to_complete: string | null;
  description: string;
  sections: Section[];
}

export interface TemplateSummary {
  id: string;
  number: string | null;
  title: string;
  kind: "plan" | "appendix";
  best_for: string;
  length: string | null;
  time_to_complete: string | null;
  file: string;
  sections: number;
}

export interface TemplateIndex {
  schema_version: number;
  description: string;
  templates: TemplateSummary[];
}

export interface Guidance {
  schema_version: number;
  how_to_use: ListItem[];
  final_checklist: ListItem[];
  disclaimer: string;
}

/** The user's answers, keyed by blank key (see `blankKey` in fields.ts). */
export type Values = Record<string, string>;
