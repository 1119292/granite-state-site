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

const MAX_BODY = 20000;

// The nearest proxy appends the address it saw. The leftmost value is the one a visitor can set.
function networkKey(request) {
  const parts = (request.headers.get("x-forwarded-for") || "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.at(-1) || "unknown";
}

function hitHash(key) {
  return createHash("sha256").update(key).digest("hex").slice(0, 32);
}

async function recentHits(ipHash) {
  const rows = await sql(
    "select count(*)::int as n from rate_hits where ip_hash = $1 and created_at > now() - interval '1 hour'",
    [ipHash],
  );
  return rows[0]?.n ?? 0;
}

export async function rateLimit(request, email) {
  const keys = [networkKey(request)];
  const sender = String(email || "").trim().toLowerCase();
  if (sender) keys.push(`mail:${sender}`);
  const hashes = keys.map(hitHash);
  for (const ipHash of hashes) {
    if ((await recentHits(ipHash)) >= 8) return false;
  }
  for (const ipHash of hashes) {
    await sql("insert into rate_hits (ip_hash) values ($1)", [ipHash]);
  }
  await sql("delete from rate_hits where created_at < now() - interval '2 hours'");
  return true;
}

export async function readLimitedBody(request, max = MAX_BODY) {
  const declared = request.headers.get("content-length");
  if (declared !== null && declared !== "") {
    const len = Number(declared);
    if (!Number.isFinite(len) || len < 0 || len > max) return { tooLarge: true };
  }
  if (!request.body) return { bytes: new Uint8Array() };
  const reader = request.body.getReader();
  const chunks = [];
  let received = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > max) {
        await reader.cancel().catch(() => {});
        return { tooLarge: true };
      }
      chunks.push(value);
    }
  } catch {
    return { invalid: true };
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes };
}

export function clean(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

export function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 200;
}
