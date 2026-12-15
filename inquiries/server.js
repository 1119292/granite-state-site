const { createHash, timingSafeEqual } = require("node:crypto");
const http = require("node:http");
const { Pool } = require("pg");

const SITE = "https://granite-state-automation.onrender.com";
const MAX_BODY = 20000;
const PORT = Number(process.env.PORT) || 10000;

const databaseUrl = (process.env.DATABASE_URL || "").trim();
if (!databaseUrl) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const pool = new Pool({
  connectionString: databaseUrl,
  max: 4,
  ssl: databaseUrl.includes(".render.com") ? { rejectUnauthorized: true } : undefined,
});

function tokenOk(header) {
  const expected = (process.env.INQUIRY_SYNC_TOKEN || "").trim();
  if (!expected) return false;
  const got = (header || "").startsWith("Bearer ") ? header.slice(7).trim() : "";
  const a = createHash("sha256").update(got).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

function networkKey(req) {
  const parts = String(req.headers["x-forwarded-for"] || "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.at(-1) || "unknown";
}

function hitHash(key) {
  return createHash("sha256").update(key).digest("hex").slice(0, 32);
}

function clean(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 200;
}

function readBody(req) {
  return new Promise((resolve) => {
    const declared = req.headers["content-length"];
    if (declared !== undefined && declared !== "") {
      const len = Number(declared);
      if (!Number.isFinite(len) || len < 0 || len > MAX_BODY) {
        req.resume();
        resolve({ tooLarge: true });
        return;
      }
    }
    const chunks = [];
    let received = 0;
    req.on("data", (chunk) => {
      received += chunk.length;
      if (received > MAX_BODY) {
        req.destroy();
        resolve({ tooLarge: true });
      } else {
        chunks.push(chunk);
      }
    });
    req.on("end", () => {
      if (received > MAX_BODY) return;
      resolve({ bytes: Buffer.concat(chunks) });
    });
    req.on("error", () => resolve({ invalid: true }));
  });
}

function send(res, status, body, extra = {}) {
  const payload = typeof body === "string" ? body : JSON.stringify(body);
  res.writeHead(status, {
    "content-type": typeof body === "string" ? "text/plain; charset=utf-8" : "application/json",
    "cache-control": "no-store",
    ...extra,
  });
  res.end(payload);
}

function redirect(res, sent) {
  res.writeHead(303, {
    location: `${SITE}/?sent=${sent}#contact`,
    "cache-control": "no-store",
  });
  res.end();
}

async function migrate() {
  await pool.query(`
    create table if not exists inquiries (
      id integer generated always as identity primary key,
      name text not null,
      email text not null,
      message text not null,
      status text not null default 'new' check (status in ('new', 'contacted', 'won', 'lost')),
      created_at timestamptz not null default now()
    )
  `);
  await pool.query(`
    create table if not exists rate_hits (
      ip_hash text not null,
      created_at timestamptz not null default now()
    )
  `);
}

async function allowSend(client, ipHash) {
  await client.query("select pg_advisory_xact_lock(hashtext($1))", [ipHash]);
  const count = await client.query(
    "select count(*)::int as n from rate_hits where ip_hash = $1 and created_at > now() - interval '1 hour'",
    [ipHash],
  );
  if ((count.rows[0]?.n ?? 0) >= 8) return false;
  await client.query("insert into rate_hits (ip_hash) values ($1)", [ipHash]);
  await client.query("delete from rate_hits where created_at < now() - interval '2 hours'");
  return true;
}

async function createInquiry(name, email, message, ipHash) {
  const client = await pool.connect();
  try {
    await client.query("begin");
    const allowed = await allowSend(client, ipHash);
    if (!allowed) {
      await client.query("rollback");
      return { limited: true };
    }
    await client.query(
      "insert into inquiries (name, email, message) values ($1, $2, $3)",
      [name, email, message],
    );
    await client.query("commit");
    return { ok: true };
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function handlePost(req, res) {
  const asJson = String(req.headers["content-type"] || "").includes("application/json");
  const read = await readBody(req);
  if (read.tooLarge) return send(res, 413, { error: "too_large" });
  if (read.invalid || !read.bytes) {
    return asJson ? send(res, 400, { error: "invalid" }) : redirect(res, "0");
  }
  let name;
  let email;
  let message;
  let trap;
  try {
    const text = read.bytes.toString("utf8");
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
    return asJson ? send(res, 400, { error: "invalid" }) : redirect(res, "0");
  }
  if (String(trap ?? "").trim() !== "") {
    return asJson ? send(res, 200, { ok: true }) : redirect(res, "1");
  }
  name = clean(name, 200);
  email = clean(email, 200);
  message = clean(message, 5000);
  if (!name || !validEmail(email) || !message) {
    return asJson ? send(res, 400, { error: "invalid" }) : redirect(res, "0");
  }
  const saved = await createInquiry(name, email, message, hitHash(networkKey(req)));
  if (saved.limited) {
    return asJson ? send(res, 429, { error: "slow_down" }) : redirect(res, "2");
  }
  return asJson ? send(res, 200, { ok: true }) : redirect(res, "1");
}

async function handleList(req, res) {
  if (!(process.env.INQUIRY_SYNC_TOKEN || "").trim()) return send(res, 503, { error: "not_configured" });
  if (!tokenOk(req.headers.authorization)) return send(res, 401, { error: "unauthorized" });
  const result = await pool.query(
    "select id, name, email, message, status, created_at from inquiries order by created_at desc",
  );
  return send(res, 200, { inquiries: result.rows });
}

async function handleDelete(req, res) {
  if (!(process.env.INQUIRY_SYNC_TOKEN || "").trim()) return send(res, 503, { error: "not_configured" });
  if (!tokenOk(req.headers.authorization)) return send(res, 401, { error: "unauthorized" });
  const read = await readBody(req);
  if (read.tooLarge || read.invalid || !read.bytes) return send(res, 400, { error: "invalid" });
  let body;
  try {
    body = JSON.parse(read.bytes.toString("utf8"));
  } catch {
    return send(res, 400, { error: "invalid" });
  }
  const id = Number(body?.id);
  if (!Number.isInteger(id) || id < 1) return send(res, 400, { error: "invalid" });
  const result = await pool.query("delete from inquiries where id = $1 returning id", [id]);
  if (!result.rows.length) return send(res, 404, { error: "not_found" });
  return send(res, 200, { ok: true });
}

async function handleStatus(req, res) {
  if (!(process.env.INQUIRY_SYNC_TOKEN || "").trim()) return send(res, 503, { error: "not_configured" });
  if (!tokenOk(req.headers.authorization)) return send(res, 401, { error: "unauthorized" });
  const read = await readBody(req);
  if (read.tooLarge || read.invalid || !read.bytes) return send(res, 400, { error: "invalid" });
  let body;
  try {
    body = JSON.parse(read.bytes.toString("utf8"));
  } catch {
    return send(res, 400, { error: "invalid" });
  }
  const id = Number(body?.id);
  const status = String(body?.status || "");
  const allowed = new Set(["new", "contacted", "won", "lost"]);
  if (!Number.isInteger(id) || id < 1 || !allowed.has(status)) return send(res, 400, { error: "invalid" });
  const result = await pool.query(
    "update inquiries set status = $1 where id = $2 returning id",
    [status, id],
  );
  if (!result.rows.length) return send(res, 404, { error: "not_found" });
  return send(res, 200, { ok: true });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  try {
    if (req.method === "GET" && url.pathname === "/healthz") return send(res, 200, "ok");
    if (req.method === "POST" && url.pathname === "/api/inquiries") return await handlePost(req, res);
    if (req.method === "GET" && url.pathname === "/api/inquiries") return await handleList(req, res);
    if (req.method === "POST" && url.pathname === "/api/inquiries/status") return await handleStatus(req, res);
    if (req.method === "POST" && url.pathname === "/api/inquiries/delete") return await handleDelete(req, res);
    return send(res, 404, { error: "not_found" });
  } catch (error) {
    console.error("request_failed");
    if (!res.headersSent) send(res, 500, { error: "unavailable" });
  }
});

migrate()
  .then(() => {
    server.listen(PORT, "0.0.0.0", () => {
      console.log("listening");
    });
  })
  .catch((error) => {
    console.error("migrate_failed");
    process.exit(1);
  });
