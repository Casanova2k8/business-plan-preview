import {
  AlignmentType,
  Document,
  ExternalHyperlink,
  Footer,
  HeadingLevel,
  LevelFormat,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type ParagraphChild,
} from "docx";
import { DRAFT_NOTICE } from "./draft";
import { leafKey, toRuns, type Run } from "./fill";
import type { Block, Leaf, ListItem, Template, Values } from "./types";

const ORDERED = "ordered-list";

/** Word text runs for a leaf. Unfilled blanks are highlighted so they stand out. */
function runs(leaf: Leaf, key: string | null, values: Values, extra: { bold?: boolean } = {}): ParagraphChild[] {
  return toRuns(leaf, key, values).flatMap((r: Run): ParagraphChild[] => {
    const opts = {
      bold: r.bold || extra.bold,
      italics: r.italic,
      highlight: r.blank && !r.blank.filled ? ("yellow" as const) : undefined,
    };
    if (r.href) {
      return [new ExternalHyperlink({ link: r.href, children: [new TextRun({ ...opts, text: r.text, style: "Hyperlink" })] })];
    }
    // User text may span several lines; each line after the first gets a break.
    return r.text.split("\n").map((text, i) => new TextRun({ ...opts, text, break: i > 0 ? 1 : 0 }));
  });
}

const fixed = (text: string): Leaf => ({ text, editable: false });

function listParagraphs(
  block: Extract<Block, { type: "list" }>,
  items: ListItem[],
  values: Values,
  instance: number,
  level = 0,
  path: string[] = [],
): Paragraph[] {
  return items.flatMap((item) => {
    const key = item.editable ? leafKey.item(block.id, ...path, item.id) : null;
    const prefix: ParagraphChild[] = [];
    if (item.operator) prefix.push(new TextRun(`${item.operator} `));
    if (item.label) prefix.push(new TextRun({ text: item.text ? `${item.label}: ` : item.label, bold: true }));
    const paragraph = new Paragraph({
      children: [...prefix, ...runs(item, key, values)],
      // Field lists ("Label: value") are plain lines at the top level, with
      // nested items (e.g. TAM/SAM/SOM under Market size) as bullets below.
      ...(block.style === "ordered"
        ? { numbering: { reference: ORDERED, level, instance } }
        : block.style === "fields"
          ? level > 0 ? { bullet: { level: level - 1 } } : {}
          : { bullet: { level } }),
    });
    const children = item.children
      ? listParagraphs(block, item.children, values, instance, level + 1, [...path, item.id])
      : [];
    return [paragraph, ...children];
  });
}

function table(block: Extract<Block, { type: "table" }>, values: Values): Table {
  const cell = (children: ParagraphChild[]) => new TableCell({ children: [new Paragraph({ children })] });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: block.columns.map((c) => cell(runs(fixed(c), null, values, { bold: true }))),
      }),
      ...block.rows.map(
        (row, r) =>
          new TableRow({
            children: row.map((leaf, c) => cell(runs(leaf, leaf.editable ? leafKey.cell(block.id, r, c) : null, values))),
          }),
      ),
    ],
  });
}

/** Builds the filled-in plan as a Word document. */
export async function buildDocx(template: Template, values: Values, disclaimer: string): Promise<Blob> {
  const body: (Paragraph | Table)[] = [
    new Paragraph({ text: template.title, heading: HeadingLevel.TITLE }),
    new Paragraph({ children: [new TextRun({ text: DRAFT_NOTICE.toUpperCase(), bold: true })] }),
  ];
  let orderedInstance = 0;

  for (const section of template.sections) {
    const title = section.number ? `${section.number}. ${section.title}` : section.title;
    body.push(new Paragraph({ text: title, heading: HeadingLevel.HEADING_1 }));

    for (const block of section.blocks) {
      switch (block.type) {
        case "heading":
          body.push(new Paragraph({ children: runs(fixed(block.text), null, values), heading: HeadingLevel.HEADING_2 }));
          break;
        case "note":
          // Notes are guidance for whoever fills in the template, not plan content.
          break;
        case "paragraph":
          body.push(new Paragraph({ children: runs(block, block.id, values) }));
          break;
        case "diagram":
          body.push(
            new Paragraph({
              children: toRuns(block, block.id, values).flatMap((r) =>
                r.text.split("\n").map((text, i) => new TextRun({ text, font: "Consolas", break: i > 0 ? 1 : 0 })),
              ),
            }),
          );
          break;
        case "prompt":
          body.push(new Paragraph({ children: runs(fixed(block.question), null, values, { bold: true }) }));
          block.answer.forEach((leaf, n) =>
            body.push(new Paragraph({ children: runs(leaf, leafKey.answer(block.id, n), values) })),
          );
          break;
        case "quote":
          block.lines.forEach((leaf, n) =>
            body.push(
              new Paragraph({ children: runs(leaf, leafKey.line(block.id, n), values), indent: { left: 720 } }),
            ),
          );
          break;
        case "list":
          body.push(...listParagraphs(block, block.items, values, ++orderedInstance));
          break;
        case "table":
          body.push(table(block, values), new Paragraph({}));
          break;
      }
    }
  }

  const doc = new Document({
    creator: "Business Plan Creator",
    title: template.title,
    numbering: {
      config: [
        {
          reference: ORDERED,
          levels: [0, 1, 2].map((level) => ({
            level,
            format: LevelFormat.DECIMAL,
            text: `%${level + 1}.`,
            alignment: AlignmentType.START,
            style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
          })),
        },
      ],
    },
    sections: [
      {
        children: body,
        footers: {
          default: new Footer({
            children: [new Paragraph({ children: [new TextRun({ text: disclaimer, italics: true, size: 16 })] })],
          }),
        },
      },
    ],
  });
  return Packer.toBlob(doc);
}
