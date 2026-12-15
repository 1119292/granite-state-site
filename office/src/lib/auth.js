import { headers } from "next/headers";
import { getIdentity, requireIdentity } from "../../cursor/identity";

export async function viewer() {
  const identity = await getIdentity(await headers());
  if (!identity.verified || identity.kind !== "person") return null;
  return identity;
}

export async function personOrResponse(request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  if (identity.kind !== "person" || identity.stage === "preview") {
    return Response.json(
      { error: "unauthorized" },
      { status: 403, headers: { "cache-control": "private, no-store" } },
    );
  }
  return identity;
}

export function allowedWrite(request) {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin" || site === "none";
  const origin = request.headers.get("origin");
  return Boolean(origin && origin !== "null");
}

export function redirectTo(path) {
  return new Response(null, {
    status: 303,
    headers: { location: path, "cache-control": "private, no-store" },
  });
}

export async function guard(request) {
  if (!allowedWrite(request)) {
    return Response.json(
      { error: "forbidden" },
      { status: 403, headers: { "cache-control": "private, no-store" } },
    );
  }
  return personOrResponse(request);
}
