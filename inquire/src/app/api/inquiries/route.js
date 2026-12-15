import { sql } from "../../../lib/db";
import { clean, corsHeaders, rateLimit, readLimitedBody, tokenOk, validEmail } from "../../../lib/guard";

export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" };

function json(body, status, extra = {}) {
  return Response.json(body, { status, headers: { ...NO_STORE, ...extra } });
}

export async function OPTIONS(request) {
  const cors = corsHeaders(request);
  if (!cors["access-control-allow-origin"]) return new Response(null, { status: 403 });
  return new Response(null, { status: 204, headers: cors });
}

export async function GET(request) {
  if (!process.env.INQUIRY_SYNC_TOKEN?.trim()) return json({ error: "not_configured" }, 503);
  if (!tokenOk(request)) return json({ error: "unauthorized" }, 401);
  const inquiries = await sql(
    "select id, name, email, message, status, created_at from inquiries order by created_at desc",
  );
  return json({ inquiries });
}

export async function POST(request) {
  const cors = corsHeaders(request);
  const asJson = (request.headers.get("content-type") || "").includes("application/json");
  const read = await readLimitedBody(request);
  if (read.tooLarge) return json({ error: "too_large" }, 413, cors);
  if (read.invalid) return invalid(asJson, cors);
  let name;
  let email;
  let message;
  let trap;
  try {
    const text = new TextDecoder().decode(read.bytes);
    if (asJson) {
      const body = JSON.parse(text);
      name = body?.name;
      email = body?.email;
      message = body?.message;
      trap = body?.company_website;
    } else {
      const form = new URLSearchParams(text);
      name = form.get("name");
      email = form.get("email");
      message = form.get("message");
      trap = form.get("company_website");
    }
  } catch {
    return invalid(asJson, cors);
  }
  if (String(trap ?? "").trim() !== "") return ok(asJson, cors);
  name = clean(name, 200);
  email = clean(email, 200);
  message = clean(message, 5000);
  if (!name || !validEmail(email) || !message) return invalid(asJson, cors);
  if (!(await rateLimit(request, email))) {
    return asJson
      ? json({ error: "slow_down" }, 429, cors)
      : new Response(null, { status: 303, headers: { location: "/?sent=2", ...NO_STORE, ...cors } });
  }
  await sql("insert into inquiries (name, email, message) values ($1, $2, $3)", [name, email, message]);
  return ok(asJson, cors);
}

function ok(asJson, cors) {
  if (asJson) return json({ ok: true }, 200, cors);
  return new Response(null, { status: 303, headers: { location: "/?sent=1", ...NO_STORE, ...cors } });
}

function invalid(asJson, cors) {
  if (asJson) return json({ error: "invalid" }, 400, cors);
  return new Response(null, { status: 303, headers: { location: "/?sent=0", ...NO_STORE, ...cors } });
}
