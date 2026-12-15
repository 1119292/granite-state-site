import { guard, redirectTo } from "../../../lib/auth";
import { sql } from "../../../lib/db";
import { checked, intId } from "../../../lib/money";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const identity = await guard(request);
  if (identity instanceof Response) return identity;
  const form = await request.formData();
  const id = intId(form.get("id"));
  if (!id) return redirectTo("/jobs?e=1");
  if (form.get("action") === "delete") {
    await sql("delete from jobs where id = $1", [id]);
    return redirectTo("/jobs");
  }
  const status = form.get("status") === "done" ? "done" : "open";
  await sql(
    "update jobs set status = $1, deposit_cleared = $2, balance_cleared = $3 where id = $4",
    [status, checked(form, "deposit_cleared"), checked(form, "balance_cleared"), id],
  );
  return redirectTo("/jobs");
}
