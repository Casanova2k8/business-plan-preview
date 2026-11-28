import { getDb } from "@/lib/db";

/** Liveness check for Docker: the server is up and the database answers. */
export function GET() {
  getDb().prepare("SELECT 1").get();
  return Response.json({ status: "ok" });
}
