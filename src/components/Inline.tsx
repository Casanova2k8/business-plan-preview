import type { ReactNode } from "react";
import type { Run } from "@/lib/fill";

/** Renders inline runs. Blanks are clickable when `onBlankClick` is given. */
export function Inline({ runs, onBlankClick }: { runs: Run[]; onBlankClick?: (key: string) => void }) {
  return runs.map((r, i) => {
    let node: ReactNode = r.text;
    if (r.href) node = <a href={r.href} className="underline underline-offset-2">{node}</a>;
    if (r.italic) node = <em>{node}</em>;
    if (r.bold) node = <strong>{node}</strong>;
    if (!r.blank) return <span key={i}>{node}</span>;

    const blank = r.blank;
    const className = blank.filled ? "blank blank-filled" : "blank blank-empty";
    // An empty whole-leaf blank has no text; show a short gap to click on.
    const content = r.text === "" ? "   " : node;
    return onBlankClick ? (
      <button
        key={i}
        type="button"
        className={className}
        onClick={() => onBlankClick(blank.key)}
        title={blank.filled ? "Edit this answer" : `Fill in: ${blank.hint || "this blank"}`}
      >
        {content}
      </button>
    ) : (
      <span key={i} className={className}>{content}</span>
    );
  });
}
