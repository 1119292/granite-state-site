import { guard, redirectTo } from "../../../lib/auth";
import { sql } from "../../../lib/db";
import { intId } from "../../../lib/money";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const identity = await guard(request);
  if (identity instanceof Response) return identity;
  const form = await request.formData();
  const clientId = intId(form.get("client_id"));
  const title = String(form.get("title") || "").trim();
  if (!clientId || !title || title.length > 200) return redirectTo("/jobs?e=1");
  const found = await sql("select id from clients where id = $1", [clientId]);
  if (!found.length) return redirectTo("/jobs?e=1");
  await sql("insert into jobs (client_id, title) values ($1, $2)", [clientId, title]);
  return redirectTo("/jobs");
}
