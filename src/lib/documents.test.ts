import { describe, expect, it } from "vitest";
import { fieldSpecs } from "./ai";
import { createUser, openDb } from "./db";
import { createDocument, deleteDocument, documentTitle, getDocument, listDocuments, saveDocument } from "./documents";
import { getPlan } from "./templates";

function setup() {
  const db = openDb(":memory:");
  const jane = createUser(db, "jane@acme.com", "Jane", "h")!;
  const sam = createUser(db, "sam@acme.com", "Sam", "h")!;
  return { db, jane: jane.id, sam: sam.id };
}

const nameKey = fieldSpecs(getPlan("one-page")!).find((f) => f.key.includes("business-name"))!.key;

describe("documents", () => {
  it("creates a document titled after its plan, carrying a chat over", () => {
    const { db, jane } = setup();
    const id = createDocument(db, jane, "one-page", [{ role: "user", content: "hi" }])!;
    expect(getDocument(db, jane, id)).toMatchObject({ templateId: "one-page", title: "One-Page Business Plan", answers: {}, chat: [{ role: "user", content: "hi" }] });
  });

  it("refuses an unknown plan", () => {
    const { db, jane } = setup();
    expect(createDocument(db, jane, "nope")).toBeNull();
  });

  it("saves answers and chat, and retitles after the business name", () => {
    const { db, jane } = setup();
    const id = createDocument(db, jane, "one-page")!;
    expect(saveDocument(db, jane, id, { [nameKey]: "Acme Coffee" }, [{ role: "assistant", content: "ok" }])).toBe(true);
    expect(getDocument(db, jane, id)).toMatchObject({ title: "Acme Coffee", answers: { [nameKey]: "Acme Coffee" }, chat: [{ role: "assistant", content: "ok" }] });
  });

  it("lists only the user's documents, newest first, with progress", () => {
    const { db, jane, sam } = setup();
    const first = createDocument(db, jane, "one-page")!;
    const second = createDocument(db, jane, "lean-canvas")!;
    createDocument(db, sam, "traditional");
    saveDocument(db, jane, first, { [nameKey]: "Acme" }, []);

    const list = listDocuments(db, jane);
    expect(list.map((d) => d.id).sort()).toEqual([first, second].sort());
    const one = list.find((d) => d.id === first)!;
    expect(one).toMatchObject({ planTitle: "One-Page Business Plan", title: "Acme", filled: 1 });
    expect(one.total).toBeGreaterThan(1);
  });

  it("keeps other users out", () => {
    const { db, jane, sam } = setup();
    const id = createDocument(db, jane, "one-page")!;
    expect(getDocument(db, sam, id)).toBeNull();
    expect(saveDocument(db, sam, id, { [nameKey]: "Hacked" }, [])).toBe(false);
    expect(deleteDocument(db, sam, id)).toBe(false);
    expect(getDocument(db, jane, id)?.title).toBe("One-Page Business Plan");
  });

  it("deletes a document", () => {
    const { db, jane } = setup();
    const id = createDocument(db, jane, "one-page")!;
    expect(deleteDocument(db, jane, id)).toBe(true);
    expect(getDocument(db, jane, id)).toBeNull();
  });

  it("titles unknown plans safely", () => {
    expect(documentTitle("nope", {})).toBe("Untitled plan");
  });
});
