"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { StoredMessage } from "@/lib/ai";
import type { User } from "@/lib/db";
import type { Document } from "@/lib/documents";
import { DRAFT_NOTICE } from "@/lib/draft";
import { allBlankKeys, businessName, collectFields, downloadName } from "@/lib/fields";
import type { Template, Values } from "@/lib/types";
import { AppHeader } from "./AppHeader";
import { ChatOverlay } from "./ChatOverlay";
import { DraftBadge } from "./DraftBadge";
import { PlanDocument } from "./PlanDocument";
import { inputId, PlanForm } from "./PlanForm";

type Tab = "form" | "preview";
type SaveState = "saved" | "saving" | "error";

const SAVE_DELAY_MS = 800;

/**
 * Edit one saved document: the form and a live preview side by side (tabs on
 * small screens), the AI chat, Word download and print. Answers and the chat
 * autosave to the user's account a moment after each change.
 */
export function PlanEditor({ user, doc, template, disclaimer }: { user: User; doc: Document; template: Template; disclaimer: string }) {
  const router = useRouter();
  const [values, setValues] = useState<Values>(doc.answers);
  const [chat, setChat] = useState<StoredMessage[]>(doc.chat);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [tab, setTab] = useState<Tab>("form");
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sections = useMemo(() => collectFields(template), [template]);
  const keys = useMemo(() => allBlankKeys(sections), [sections]);
  const filled = keys.filter((k) => values[k]?.trim()).length;
  const title = businessName(sections, values) ?? template.title;

  // Autosave: changes wait in `unsaved` for a pause in typing, then are sent together.
  // Leaving the page (in-app link, tab close, tab hidden) sends them at once.
  const unsaved = useRef<{ answers: Values; chat: StoredMessage[] } | null>(null);
  const lastSave = useRef(0);

  /** Sends unsaved changes now. Resolves true once something was saved. */
  const flush = useCallback(async (leaving = false): Promise<boolean> => {
    const pending = unsaved.current;
    if (!pending) return false;
    unsaved.current = null;
    const save = ++lastSave.current;
    const body = JSON.stringify(pending);
    try {
      // keepalive lets the request outlive a closing page; browsers cap such bodies at 64 KB.
      const res = await fetch(`/api/docs/${doc.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: leaving && body.length < 60_000,
      });
      if (!res.ok) unsaved.current ??= pending; // retried with the next change
      if (save === lastSave.current && !unsaved.current) setSaveState("saved");
      else if (!res.ok) setSaveState("error");
      return res.ok;
    } catch {
      unsaved.current ??= pending;
      setSaveState("error");
      return false;
    }
  }, [doc.id]);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    unsaved.current = { answers: values, chat };
    setSaveState("saving");
    const timer = setTimeout(() => flush(), SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [values, chat, flush]);

  useEffect(() => {
    const leave = () => flush(true);
    const hidden = () => document.visibilityState === "hidden" && flush(true);
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hidden);
      // Navigating away inside the app: save, then refresh the page we went to
      // (e.g. the dashboard), which was rendered before this save landed.
      flush(true).then((saved) => saved && router.refresh());
    };
  }, [flush, router]);

  const setValue = useCallback((key: string, value: string) => {
    setValues((v) => {
      const next = { ...v };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });
  }, []);
  const merge = useCallback((updates: Values) => setValues((v) => ({ ...v, ...updates })), []);

  /** Jump from a blank in the preview to its input. */
  const focusBlank = (key: string) => {
    setTab("form");
    requestAnimationFrame(() => {
      const el = document.getElementById(inputId(key));
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      el?.focus({ preventScroll: true });
    });
  };

  const download = async () => {
    setDownloading(true);
    setError(null);
    try {
      // Loaded on demand: the Word library is only needed for this action.
      const { buildDocx } = await import("@/lib/docx");
      const blob = await buildDocx(template, values, disclaimer);
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement("a"), { href: url, download: downloadName(template.id, sections, values) });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      console.error(e);
      setError("Sorry, the Word document could not be created. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  /** A small-screen view switch: a toggle button that says which panel it shows. */
  const viewButton = (t: Tab, label: string) => (
    <button
      type="button"
      aria-pressed={tab === t}
      aria-controls={`panel-${t}`}
      onClick={() => setTab(t)}
      className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium ${tab === t ? "bg-surface text-fg shadow-sm" : "text-muted"}`}
    >
      {label}
    </button>
  );

  const saveLabel = { saved: "All changes saved", saving: "Saving…", error: "Couldn't save. Retrying on your next change." }[saveState];

  return (
    <div className="flex flex-1 flex-col">
      <AppHeader user={user} />
      <div className="sticky top-0 z-10 border-b border-rule bg-bg/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
          <Link href="/" className="text-sm text-muted hover:text-fg">← Documents</Link>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-lg font-semibold">{title}</h1>
              <DraftBadge />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              <span>{template.title}</span>
              <span className="flex items-center gap-2">
                <span className="h-1.5 w-28 overflow-hidden rounded-full bg-rule" aria-hidden>
                  <span className="block h-full bg-teal transition-[width]" style={{ width: `${keys.length ? (filled / keys.length) * 100 : 0}%` }} />
                </span>
                <span className="tabular-nums">{filled} of {keys.length} filled</span>
              </span>
              <span role="status" className={saveState === "error" ? "text-danger" : ""}>{saveLabel}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => window.print()} className="btn btn-secondary">Print / PDF</button>
            <button type="button" onClick={download} disabled={downloading} className="btn btn-primary">
              {downloading ? "Preparing…" : "Download .docx"}
            </button>
          </div>
        </div>
        {error && <p role="alert" className="mx-auto max-w-7xl px-4 pb-2 text-sm text-danger">{error}</p>}
        <div className="mx-auto max-w-7xl px-4 pb-3 lg:hidden">
          <div role="group" aria-label="View" className="flex w-full gap-1 rounded-lg bg-rule/60 p-1">
            {viewButton("form", "Fill in")}
            {viewButton("preview", "Preview")}
          </div>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] print:block print:p-0">
        <section id="panel-form" aria-label="Fill in your plan" className={`${tab === "form" ? "" : "hidden"} lg:block print:hidden`}>
          <p className="mb-4 text-sm text-muted">{template.description}</p>
          <PlanForm sections={sections} values={values} onChange={setValue} />
        </section>
        <section id="panel-preview" aria-label="Plan preview" className={`${tab === "preview" ? "" : "hidden"} lg:block print:block`}>
          <div className="sheet lg:sticky lg:top-40 lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto print:static print:max-h-none print:overflow-visible">
            <p className="draft-notice">{DRAFT_NOTICE}</p>
            <PlanDocument template={template} values={values} onBlankClick={focusBlank} />
            <p className="mt-10 border-t border-rule pt-3 text-xs italic text-muted">{disclaimer}</p>
          </div>
        </section>
      </div>
      <ChatOverlay mode="plan" template={template} values={values} onUpdates={merge} initialMessages={doc.chat} onMessages={setChat} />
    </div>
  );
}
