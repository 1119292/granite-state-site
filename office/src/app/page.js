import { viewer } from "../lib/auth";
import { sql } from "../lib/db";
import { fetchInquiries } from "../lib/inquiries";
import { BALANCE_CENTS, DEPOSIT_CENTS, GOAL_CENTS, GOAL_LABEL, dollars, flag } from "../lib/money";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const who = await viewer();
  if (!who) return <p className="empty">Sign in with Grok Bot to use this office.</p>;
  if (who.stage === "preview") return <p className="empty">This preview does not open office records.</p>;

  const [jobs, ledger, inbox] = await Promise.all([
    sql("select status, deposit_cleared, balance_cleared from jobs"),
    sql("select amount_cents, cleared from ledger"),
    fetchInquiries(),
  ]);

  let openJobs = 0;
  let dueCount = 0;
  let dueCents = 0;
  let cleared = 0;
  for (const job of jobs) {
    if (job.status === "open") openJobs += 1;
    if (!flag(job.deposit_cleared)) {
      dueCount += 1;
      dueCents += DEPOSIT_CENTS;
    } else cleared += DEPOSIT_CENTS;
    if (!flag(job.balance_cleared)) {
      dueCount += 1;
      dueCents += BALANCE_CENTS;
    } else cleared += BALANCE_CENTS;
  }
  for (const row of ledger) {
    const amount = Number(row.amount_cents);
    if (flag(row.cleared)) cleared += amount;
    else if (amount > 0) {
      dueCount += 1;
      dueCents += amount;
    }
  }
  const newCount = inbox.ok ? inbox.inquiries.filter((row) => row.status === "new").length : null;

  return (
    <>
      <h1>Dashboard</h1>
      <div className="grid">
        <section className="card">
          <h2>New inquiries</h2>
          <p className="metric">{newCount === null ? "—" : newCount}</p>
        </section>
        <section className="card">
          <h2>Open jobs</h2>
          <p className="metric">{openJobs}</p>
        </section>
        <section className="card">
          <h2>Invoices due</h2>
          <p className="metric">{dueCount}</p>
          <p className="muted">{dollars(dueCents)} not yet cleared</p>
        </section>
        <section className="card">
          <h2>Cleared revenue</h2>
          <p className="metric">{dollars(cleared)}</p>
          <p className="muted">of {dollars(GOAL_CENTS)} by {GOAL_LABEL}</p>
          <progress max={GOAL_CENTS} value={Math.max(0, Math.min(cleared, GOAL_CENTS))} />
        </section>
      </div>
      <p className="muted">
        Website jobs are $150 to start and $150 on delivery. Mark a payment cleared only after the money has arrived.
        Do not enter those same payments again in the ledger.
      </p>
      {newCount === null ? <p className="muted">{inboxNote(inbox.reason)}</p> : null}
    </>
  );
}

function inboxNote(reason) {
  if (reason === "not_configured") return "Inquiry inbox is not connected yet.";
  if (reason === "bad_url") return "The inquiry service address is not valid.";
  return "The inquiry service did not respond.";
}
