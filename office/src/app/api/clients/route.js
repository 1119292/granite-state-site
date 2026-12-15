import { guard, redirectTo } from "../../../lib/auth";
import { sql } from "../../../lib/db";
import { intId } from "../../../lib/money";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const identity = await guard(request);
  if (identity instanceof Response) return identity;
  const form = await request.formData();
  if (form.get("action") === "delete") {
    const id = intId(form.get("id"));
    if (!id) return redirectTo("/jobs?e=1");
    const rows = await sql(
      "delete from clients where id = $1 and not exists (select 1 from jobs where client_id = $1) returning id",
      [id],
    );
    return redirectTo(rows.length ? "/jobs" : "/jobs?e=2");
  }
  const name = String(form.get("name") || "").trim();
  const email = String(form.get("email") || "").trim();
  const notes = String(form.get("notes") || "").trim();
  if (!name || name.length > 200 || notes.length > 2000) return redirectTo("/jobs?e=1");
  if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return redirectTo("/jobs?e=1");
  }
  await sql("insert into clients (name, email, notes) values ($1, $2, $3)", [name, email, notes]);
  return redirectTo("/jobs");
}
