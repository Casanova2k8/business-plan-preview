"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { startDocument } from "@/app/documents";
import { fieldSpecs, MAX_MESSAGE, type ChatResult, type StoredMessage } from "@/lib/ai";
import type { Template, TemplateSummary, Values } from "@/lib/types";

const RECENT_MESSAGES = 40;
const TRY_AGAIN = "Something went wrong. Please try again.";

type Props = (
  | { mode: "home"; plans: TemplateSummary[] }
  | { mode: "plan"; template: Template; values: Values; onUpdates: (updates: Values) => void }
) & {
  /** The saved conversation to start from. */
  initialMessages?: StoredMessage[];
  /** Called with the whole conversation whenever it changes (for saving). */
  onMessages?: (messages: StoredMessage[]) => void;
};

/**
 * The AI chat, in a panel docked bottom-right (about 1/8 of the screen) that
 * leaves the page usable behind it. On the home page it helps choose a
 * plan; on a plan page it asks about the plan and fills in its blanks. It opens
 * on arrival; the "Chat with AI" button reopens it. On a plan page the
 * conversation is saved with the document (through `onMessages`); on the home
 * page it moves into the new document when the user opens the chosen plan.
 */
export function ChatOverlay(props: Props) {
  const { onMessages } = props;
  const [messages, setMessages] = useState<StoredMessage[]>(props.initialMessages ?? []);
  const append = (...added: StoredMessage[]) => setMessages((m) => [...m, ...added]);
  const saved = useRef(messages);
  const [opening, startOpening] = useTransition();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const greeting: StoredMessage = {
    role: "assistant",
    content:
      props.mode === "home"
        ? "Hi! I'll help you write a business plan. Tell me a little about your business: what does it do, and what stage is it at?"
        : `Let's write your ${props.template.title}. To start, tell me about your business in a sentence or two.`,
  };
  const shown = messages.length ? messages : [greeting];

  // Short labels for the blanks the AI fills, shown under its reply.
  const template = props.mode === "plan" ? props.template : null;
  const labels = useMemo(
    () => new Map(template ? fieldSpecs(template).map((f) => [f.key, f.hint && f.hint !== "Your answer" ? f.hint : f.label.split(" › ").at(-1)!]) : []),
    [template],
  );

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.show();
  }, []);

  useEffect(() => {
    if (messages === saved.current) return;
    saved.current = messages;
    onMessages?.(messages);
  }, [messages, onMessages]);

  useEffect(() => {
    list.current?.lastElementChild?.scrollIntoView({ block: "end" });
  }, [shown.length, pending]);

  const chosen = props.mode === "home" ? props.plans.find((p) => p.id === messages.findLast((m) => m.plan)?.plan) : undefined;

  async function send() {
    const text = draft.trim();
    if (!text || pending) return;
    const user: StoredMessage = { role: "user", content: text };
    const history = [...shown, user];
    if (!messages.length) append(greeting, user);
    else append(user);
    setDraft("");
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // Recent turns only: the server caps the length, and the current answers are sent separately.
          messages: history.slice(-RECENT_MESSAGES).map(({ role, content }) => ({ role, content })),
          templateId: props.mode === "plan" ? props.template.id : null,
          values: props.mode === "plan" ? props.values : {},
        }),
      });
      if (res.status === 401) return router.push("/login");
      const data = (await res.json().catch(() => null)) as (ChatResult & { error?: string }) | null;
      if (!res.ok || !data) return setError(data?.error ?? TRY_AGAIN);
      if (props.mode === "plan" && Object.keys(data.updates).length) props.onUpdates(data.updates);
      append({
        role: "assistant",
        content: data.reply,
        filled: Object.keys(data.updates).map((k) => labels.get(k) ?? k),
        plan: props.mode === "home" ? data.templateId ?? undefined : undefined,
      });
    } catch {
      setError(TRY_AGAIN); // network failure
    } finally {
      setPending(false);
    }
  }

  function openPlan(id: string) {
    startOpening(() => startDocument(id, messages));
  }

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.show()}
        className="btn btn-primary fixed bottom-5 right-5 z-20 shadow-lg print:hidden"
      >
        Chat with AI
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="chat-title"
        className="fixed inset-auto bottom-20 right-5 z-30 m-0 h-[min(max(50vh,26rem),calc(100vh-6rem))] w-[min(max(25vw,22rem),calc(100vw-2.5rem))] rounded-2xl border border-rule bg-surface p-0 text-fg shadow-2xl print:hidden"
      >
        <div className="flex h-full flex-col">
          <header className="flex items-center justify-between gap-3 border-b border-rule px-5 py-3">
            <div>
              <h2 id="chat-title" className="font-semibold">AI assistant</h2>
              <p className="text-xs text-muted">
                {props.mode === "home" ? "Find the right plan for your business" : `Filling in: ${props.template.title}`}
              </p>
            </div>
            <form method="dialog">
              <button type="submit" className="btn btn-ghost" aria-label="Close chat">Close</button>
            </form>
          </header>

          <ol ref={list} aria-live="polite" className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
            {shown.map((m, i) => (
              <li key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${m.role === "user" ? "bg-accent text-[var(--accent-fg)]" : "bg-bg"}`}>
                  <span className="sr-only">{m.role === "user" ? "You: " : "Assistant: "}</span>
                  {m.content}
                  {m.filled && m.filled.length > 0 && (
                    <p className="mt-2 flex flex-wrap gap-1.5 text-xs">
                      <span className="text-muted">Filled in:</span>
                      {m.filled.map((label, j) => <span key={j} className="chip">{label}</span>)}
                    </p>
                  )}
                </div>
              </li>
            ))}
            {pending && <li className="text-sm text-muted">Thinking…</li>}
          </ol>

          {chosen && (
            <div className="border-t border-rule px-5 py-3">
              <button type="button" onClick={() => openPlan(chosen.id)} disabled={pending || opening} className="btn btn-primary w-full">
                {opening ? "Opening…" : `Open the ${chosen.title}`}
              </button>
            </div>
          )}

          <form
            className="flex items-end gap-2 border-t border-rule px-5 py-4"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <label htmlFor="chat-input" className="sr-only">Message</label>
            <textarea
              id="chat-input"
              rows={2}
              maxLength={MAX_MESSAGE}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="Type your answer… (Enter to send, Shift+Enter for a new line)"
              className="input flex-1"
            />
            <button type="submit" disabled={pending || !draft.trim()} className="btn btn-primary">Send</button>
          </form>
          {error && <p role="alert" className="px-5 pb-3 text-sm text-danger">{error}</p>}
        </div>
      </dialog>
    </>
  );
}
