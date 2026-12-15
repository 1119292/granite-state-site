import { sql } from "../../../../lib/db";
import { tokenOk } from "../../../../lib/guard";

export const dynamic = "force-dynamic";

const STATUSES = new Set(["new", "contacted", "won", "lost"]);

function json(body, status) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

export async function POST(request) {
  if (!process.env.INQUIRY_SYNC_TOKEN?.trim()) return json({ error: "not_configured" }, 503);
  if (!tokenOk(request)) return json({ error: "unauthorized" }, 401);
  let body;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const id = Number(body?.id);
  const status = String(body?.status || "");
  if (!Number.isInteger(id) || id < 1 || !STATUSES.has(status)) return json({ error: "invalid" }, 400);
  const rows = await sql("update inquiries set status = $1 where id = $2 returning id", [status, id]);
  if (!rows.length) return json({ error: "not_found" }, 404);
  return json({ ok: true }, 200);
}
