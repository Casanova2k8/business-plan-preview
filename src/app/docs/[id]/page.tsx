import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PlanEditor } from "@/components/PlanEditor";
import { getDb } from "@/lib/db";
import { getDocument } from "@/lib/documents";
import { getCurrentUser } from "@/lib/session";
import { getGuidance, getPlan } from "@/lib/templates";

async function load(id: string) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const doc = /^\d+$/.test(id) ? getDocument(getDb(), user.id, Number(id)) : null;
  const template = doc && getPlan(doc.templateId);
  // Someone else's document looks exactly like a missing one.
  if (!doc || !template) notFound();
  return { user, doc, template };
}

export async function generateMetadata({ params }: PageProps<"/docs/[id]">): Promise<Metadata> {
  const { doc } = await load((await params).id);
  return { title: `${doc.title} · Business Plan Creator` };
}

export default async function DocumentPage({ params }: PageProps<"/docs/[id]">) {
  const { user, doc, template } = await load((await params).id);
  return <PlanEditor user={user} doc={doc} template={template} disclaimer={getGuidance().disclaimer} />;
}
