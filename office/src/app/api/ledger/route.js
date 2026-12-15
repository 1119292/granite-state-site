import { guard, redirectTo } from "../../../lib/auth";
import { sql } from "../../../lib/db";
import { checked, parseDollars } from "../../../lib/money";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const identity = await guard(request);
  if (identity instanceof Response) return identity;
  const form = await request.formData();
  const description = String(form.get("description") || "").trim();
  const amount = parseDollars(form.get("amount"));
  const entryDate = String(form.get("entry_date") || "");
  if (!description || description.length > 500 || amount == null) return redirectTo("/ledger?e=1");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entryDate) || Number.isNaN(Date.parse(`${entryDate}T00:00:00Z`))) {
    return redirectTo("/ledger?e=1");
  }
  await sql(
    "insert into ledger (entry_date, description, amount_cents, cleared) values ($1, $2, $3, $4)",
    [entryDate, description, amount, checked(form, "cleared")],
  );
  return redirectTo("/ledger");
}
