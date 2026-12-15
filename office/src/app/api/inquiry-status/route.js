import { guard, redirectTo } from "../../../lib/auth";
import { updateInquiry } from "../../../lib/inquiries";
import { intId } from "../../../lib/money";

export const dynamic = "force-dynamic";

const STATUSES = new Set(["new", "contacted", "won", "lost"]);

export async function POST(request) {
  const identity = await guard(request);
  if (identity instanceof Response) return identity;
  const form = await request.formData();
  const id = intId(form.get("id"));
  const status = String(form.get("status") || "");
  if (!id || !STATUSES.has(status)) return redirectTo("/inquiries?e=1");
  const result = await updateInquiry(id, status);
  return redirectTo(result.ok ? "/inquiries" : "/inquiries?e=1");
}
