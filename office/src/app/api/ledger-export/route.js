import { guard } from "../../../lib/auth";
import { sql } from "../../../lib/db";
import { dollars } from "../../../lib/money";

export const dynamic = "force-dynamic";

function cell(value) {
  const text = String(value ?? "");
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

function day(value) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

export async function POST(request) {
  const identity = await guard(request);
  if (identity instanceof Response) return identity;
  const rows = await sql(
    "select entry_date, description, amount_cents, cleared from ledger order by entry_date, id",
  );
  const lines = ["date,description,amount,cleared"];
  for (const row of rows) {
    lines.push(
      [
        cell(day(row.entry_date)),
        cell(row.description),
        cell(dollars(Number(row.amount_cents))),
        cell(row.cleared ? "yes" : "no"),
      ].join(","),
    );
  }
  return new Response(`${lines.join("\n")}\n`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="ledger.csv"',
      "cache-control": "private, no-store",
    },
  });
}
