function baseUrl() {
  return (process.env.INQUIRY_API_URL || "https://granite-inquiries-p2xj.onrender.com").trim().replace(/\/$/, "");
}

function token() {
  return (process.env.INQUIRY_SYNC_TOKEN || "").trim();
}

function allowed(url) {
  if (url.protocol === "https:") return true;
  return (
    (url.hostname === "127.0.0.1" || url.hostname === "localhost") &&
    url.protocol === "http:"
  );
}

async function call(path, options) {
  const base = baseUrl();
  const secret = token();
  if (!base || !secret) return { ok: false, reason: "not_configured", inquiries: [] };
  let url;
  try {
    url = new URL(path, `${base}/`);
  } catch {
    return { ok: false, reason: "bad_url", inquiries: [] };
  }
  if (!allowed(url)) return { ok: false, reason: "bad_url", inquiries: [] };
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        authorization: `Bearer ${secret}`,
        ...(options.headers || {}),
      },
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    if (response.status >= 300 && response.status < 400) {
      return { ok: false, reason: "bad_url", inquiries: [] };
    }
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      return {
        ok: response.status === 409,
        reason: response.status === 503 ? "not_configured" : response.status === 409 ? "closed" : "unavailable",
        inquiries: [],
      };
    }
    return { ok: true, reason: "", inquiries: body?.inquiries || [], body };
  } catch {
    return { ok: false, reason: "unavailable", inquiries: [] };
  }
}

const OFFICE = { "x-granite-client": "office" };

function readInbox() {
  return call("api/inquiries", { method: "GET", headers: OFFICE });
}

const HANDOFF_CHECK = "handoff-check@example.invalid";

let registered = null;

function registerOnce() {
  if (process.env.NEXT_PHASE === "phase-production-build" || !token()) return Promise.resolve();
  if (!registered) {
    registered = call("api/inquiries/setup", { method: "POST", headers: OFFICE }).then((result) => {
      if (result.reason === "unavailable") registered = null;
      return result;
    });
  }
  return registered;
}

export function fetchInquiries() {
  return registerOnce().then(async () => {
    const read = await readInbox();
    const test = (read.inquiries || []).find((row) => row.email === HANDOFF_CHECK);
    if (test?.id) {
      await call("api/inquiries/delete", {
        method: "POST",
        headers: { ...OFFICE, "content-type": "application/json" },
        body: JSON.stringify({ id: test.id }),
      });
    }
    return read;
  });
}

export function updateInquiry(id, status) {
  return call("api/inquiries/status", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id, status }),
  });
}
