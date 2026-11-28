import { Inline } from "./Inline";
import { leafKey, toRuns } from "@/lib/fill";
import type { Block, Leaf, ListItem, Template, Values } from "@/lib/types";

interface Props {
  template: Template;
  values: Values;
  onBlankClick?: (key: string) => void;
}

/** The plan as a readable document, with the user's answers filled in. */
export function PlanDocument({ template, values, onBlankClick }: Props) {
  const text = (leaf: Leaf, key: string | null) => (
    <Inline runs={toRuns(leaf, leaf.editable ? key : null, values)} onBlankClick={onBlankClick} />
  );
  const fixed = (t: string) => text({ text: t, editable: false }, null);

  const items = (block: Extract<Block, { type: "list" }>, list: ListItem[], path: string[] = []) => {
    const Tag = block.style === "ordered" ? "ol" : "ul";
    const style =
      block.style === "ordered" ? "list-decimal pl-6" : block.style === "fields" && !path.length ? "list-none" : "list-disc pl-6";
    return (
      <Tag className={`${style} space-y-1`}>
        {list.map((item) => (
          <li key={item.id}>
            {item.operator && <span className="mr-1 font-mono text-muted">{item.operator}</span>}
            {item.label && <strong>{item.label}{item.text ? ": " : ""}</strong>}
            {text(item, leafKey.item(block.id, ...path, item.id))}
            {item.children && <div className="mt-1">{items(block, item.children, [...path, item.id])}</div>}
          </li>
        ))}
      </Tag>
    );
  };

  const renderBlock = (block: Block) => {
    switch (block.type) {
      case "heading":
        return <h3 className="mt-5 text-base font-semibold">{fixed(block.text)}</h3>;
      case "note":
        return <p className="text-sm italic text-muted print:hidden">{fixed(block.text)}</p>;
      case "paragraph":
        return <p className="whitespace-pre-wrap">{text(block, leafKey.block(block.id))}</p>;
      case "diagram":
        return (
          <pre className="overflow-x-auto rounded bg-sheet-muted p-3 font-mono text-sm">
            {text(block, leafKey.block(block.id))}
          </pre>
        );
      case "prompt":
        return (
          <div>
            <p className="font-semibold">{fixed(block.question)}</p>
            {block.answer.map((leaf, n) => (
              <p key={n} className="mt-1 whitespace-pre-wrap">{text(leaf, leafKey.answer(block.id, n))}</p>
            ))}
          </div>
        );
      case "quote":
        return (
          <blockquote className="border-l-4 border-accent/40 pl-4 italic">
            {block.lines.map((leaf, n) => (
              <p key={n}>{text(leaf, leafKey.line(block.id, n))}</p>
            ))}
          </blockquote>
        );
      case "list":
        return items(block, block.items);
      case "table":
        return (
          <div className="overflow-x-auto">
            <table className="doc-table">
              <thead>
                <tr>{block.columns.map((c, i) => <th key={i}>{fixed(c)}</th>)}</tr>
              </thead>
              <tbody>
                {block.rows.map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, c) => (
                      <td key={c} className="whitespace-pre-wrap">{text(cell, leafKey.cell(block.id, r, c))}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
    }
  };

  return (
    <article className="doc font-serif">
      <h1 className="text-3xl font-semibold tracking-tight">{template.title}</h1>
      {template.sections.map((section) => (
        <section key={section.id} className="mt-8 break-inside-avoid-page">
          <h2 className="border-b border-rule pb-1 text-xl font-semibold">
            {section.number && <span className="mr-2 text-muted">{section.number}.</span>}
            {section.title}
            {section.condition && (
              <span className="ml-2 text-sm font-normal italic text-muted print:hidden">({section.condition})</span>
            )}
          </h2>
          <div className="mt-3 space-y-3 leading-relaxed">
            {section.blocks.map((block) => (
              <div key={block.id}>{renderBlock(block)}</div>
            ))}
          </div>
        </section>
      ))}
    </article>
  );
}
