import { createHash, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

const SITE = "https://granite-state-automation.onrender.com";

export function corsHeaders(request) {
  const origin = request.headers.get("origin");
  if (origin !== SITE) return {};
  return {
    "access-control-allow-origin": SITE,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "600",
    vary: "Origin",
  };
}

export function tokenOk(request) {
  const expected = process.env.INQUIRY_SYNC_TOKEN?.trim() ?? "";
  if (!expected) return false;
  const header = request.headers.get("authorization") || "";
  const got = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const a = createHash("sha256").update(got).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export async function rateLimit(request) {
  const fwd = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const ipHash = createHash("sha256").update(fwd).digest("hex").slice(0, 32);
  const rows = await sql(
    "select count(*)::int as n from rate_hits where ip_hash = $1 and created_at > now() - interval '1 hour'",
    [ipHash],
  );
  const n = rows[0]?.n ?? 0;
  if (n >= 8) return false;
  await sql("insert into rate_hits (ip_hash) values ($1)", [ipHash]);
  await sql("delete from rate_hits where created_at < now() - interval '2 hours'");
  return true;
}

export function clean(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

export function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 200;
}
