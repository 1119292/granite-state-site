import { viewer } from "../../lib/auth";
import { sql } from "../../lib/db";
import { dollars, flag } from "../../lib/money";

export const dynamic = "force-dynamic";

function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
}

function day(value) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

export default async function LedgerPage({ searchParams }) {
  const who = await viewer();
  if (!who) return <p className="empty">Sign in with Grok Bot to use this office.</p>;
  if (who.stage === "preview") return <p className="empty">This preview does not open office records.</p>;
  const query = await searchParams;
  const rows = await sql(
    "select id, entry_date, description, amount_cents, cleared from ledger order by entry_date desc, id desc",
  );

  return (
    <>
      <h1>Ledger</h1>
      <p className="muted">Manual entries only. Mark cleared only when the money has actually arrived. The ledger starts empty.</p>
      {query.e === "1" ? <p>Check the form and try again.</p> : null}
      <form className="card stack" method="post" action="/api/ledger">
        <div className="row">
          <label>Date<input type="date" name="entry_date" required defaultValue={today()} /></label>
          <label>Description<input name="description" required maxLength={500} /></label>
          <label>Amount<input name="amount" required inputMode="decimal" placeholder="150.00" /></label>
          <label className="check">
            <input type="hidden" name="cleared" value="0" />
            <input type="checkbox" name="cleared" value="1" />
            Cleared
          </label>
          <button type="submit">Add entry</button>
        </div>
      </form>
      <form method="post" action="/api/ledger-export">
        <button type="submit">Export CSV</button>
      </form>
      {rows.length === 0 ? <p className="empty">No ledger entries yet.</p> : (
        <table>
          <thead>
            <tr><th>Date</th><th>Description</th><th>Amount</th><th>Cleared</th><th></th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td data-label="Date">{day(row.entry_date)}</td>
                <td data-label="Description">{row.description}</td>
                <td data-label="Amount">{dollars(Number(row.amount_cents))}</td>
                <td data-label="Cleared">
                  <form method="post" action="/api/ledger-update" className="row">
                    <input type="hidden" name="id" value={row.id} />
                    <input type="hidden" name="cleared" value="0" />
                    <label className="check">
                      <input type="checkbox" name="cleared" value="1" defaultChecked={flag(row.cleared)} />
                      Cleared
                    </label>
                    <button type="submit">Save</button>
                  </form>
                </td>
                <td>
                  <form method="post" action="/api/ledger-update">
                    <input type="hidden" name="id" value={row.id} />
                    <button type="submit" name="action" value="delete">Remove</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
