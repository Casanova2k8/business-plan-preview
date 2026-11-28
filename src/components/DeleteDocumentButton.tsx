"use client";

import { deleteDocumentAction } from "@/app/documents";

/** Deletes a document after the user confirms. */
export function DeleteDocumentButton({ id, title }: { id: number; title: string }) {
  return (
    <form
      action={deleteDocumentAction.bind(null, id)}
      onSubmit={(e) => {
        if (!window.confirm(`Delete "${title}"? This can't be undone.`)) e.preventDefault();
      }}
    >
      <button type="submit" className="btn btn-ghost text-sm" aria-label={`Delete ${title}`}>Delete</button>
    </form>
  );
}
