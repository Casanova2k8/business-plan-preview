import Link from "next/link";
import { redirect } from "next/navigation";
import { startDocument } from "./documents";
import { AppHeader } from "@/components/AppHeader";
import { ChatOverlay } from "@/components/ChatOverlay";
import { DeleteDocumentButton } from "@/components/DeleteDocumentButton";
import { DraftBadge } from "@/components/DraftBadge";
import { getDb } from "@/lib/db";
import { listDocuments } from "@/lib/documents";
import { getCurrentUser } from "@/lib/session";
import { getGuidance, getPlanSummaries } from "@/lib/templates";

/** "today", "yesterday" or "3 days ago", from a SQLite UTC timestamp. */
function edited(sqliteUtc: string): string {
  const days = Math.floor((Date.now() - Date.parse(`${sqliteUtc.replace(" ", "T")}Z`)) / 86_400_000);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
}

export default async function Dashboard() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const docs = listDocuments(getDb(), user.id);
  const plans = getPlanSummaries();
  const { disclaimer } = getGuidance();
  const firstName = (user.name ?? "").split(" ")[0];

  return (
    <div className="flex flex-1 flex-col">
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:py-14">
        <header>
          <p className="eyebrow">Your workspace</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
            {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
          </h1>
          <p className="mt-2 max-w-2xl text-muted">
            Chat with the AI assistant to find the right plan and fill it in, or start one yourself below.
          </p>
        </header>

        <section aria-labelledby="docs" className="mt-10">
          <h2 id="docs" className="section-title">Your documents</h2>
          {docs.length === 0 ? (
            <div className="card mt-4 flex flex-col items-start gap-2 border-dashed py-10 text-muted">
              <p className="font-medium text-fg">No plans yet.</p>
              <p className="text-sm">Use the AI assistant in the corner, or pick a plan below to start your first draft.</p>
            </div>
          ) : (
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {docs.map((d) => (
                <li key={d.id} className="card flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/docs/${d.id}`} className="block truncate text-lg font-semibold hover:text-teal">{d.title}</Link>
                      <p className="truncate text-sm text-muted">{d.planTitle}</p>
                    </div>
                    <DraftBadge />
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-rule" aria-hidden>
                      <span className="block h-full bg-teal" style={{ width: `${d.total ? (d.filled / d.total) * 100 : 0}%` }} />
                    </span>
                    <span className="tabular-nums">{d.filled} of {d.total} filled</span>
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-rule pt-3 text-xs text-muted">
                    <span>Edited {edited(d.updatedAt)}</span>
                    <span className="flex items-center gap-1">
                      <DeleteDocumentButton id={d.id} title={d.title} />
                      <Link href={`/docs/${d.id}`} className="btn btn-secondary">Open</Link>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="new" className="mt-14">
          <h2 id="new" className="section-title">Start a new plan</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <li key={plan.id}>
                <form action={startDocument.bind(null, plan.id, [])} className="h-full">
                  <button type="submit" className="card group flex h-full w-full flex-col text-left transition hover:border-teal hover:shadow-md">
                    <span className="text-xs font-semibold text-muted">Plan {plan.number}</span>
                    <span className="mt-1 text-lg font-semibold group-hover:text-teal">{plan.title}</span>
                    <span className="mt-2 flex-1 text-sm text-muted">{plan.best_for}</span>
                    <span className="mt-4 flex flex-wrap gap-2 text-xs">
                      {plan.length && <span className="chip">{plan.length}</span>}
                      {plan.time_to_complete && <span className="chip">{plan.time_to_complete}</span>}
                    </span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>

        <footer className="mt-16 border-t border-rule pt-6 text-xs text-muted">
          <p>Plans created here are drafts and are subject to your review. {disclaimer}</p>
        </footer>
      </main>
      <ChatOverlay mode="home" plans={plans} />
    </div>
  );
}
