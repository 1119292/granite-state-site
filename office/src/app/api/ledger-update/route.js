import { guard, redirectTo } from "../../../lib/auth";
import { sql } from "../../../lib/db";
import { checked, intId } from "../../../lib/money";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const identity = await guard(request);
  if (identity instanceof Response) return identity;
  const form = await request.formData();
  const id = intId(form.get("id"));
  if (!id) return redirectTo("/ledger?e=1");
  if (form.get("action") === "delete") {
    await sql("delete from ledger where id = $1", [id]);
    return redirectTo("/ledger");
  }
  await sql("update ledger set cleared = $1 where id = $2", [checked(form, "cleared"), id]);
  return redirectTo("/ledger");
}
