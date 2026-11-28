/** Marks a plan as a draft that still needs the owner's review. */
export function DraftBadge() {
  return (
    <span title="Generated plans are drafts. Review them before sharing." className="badge-draft">
      Draft · needs review
    </span>
  );
}
