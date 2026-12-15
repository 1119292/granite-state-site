import { viewer } from "../../lib/auth";
import { sql } from "../../lib/db";
import { dollars, flag, BALANCE_CENTS, DEPOSIT_CENTS } from "../../lib/money";

export const dynamic = "force-dynamic";

export default async function JobsPage({ searchParams }) {
  const who = await viewer();
  if (!who) return <p className="empty">Sign in with Grok Bot to use this office.</p>;
  if (who.stage === "preview") return <p className="empty">This preview does not open office records.</p>;
  const query = await searchParams;
  const [clients, jobs] = await Promise.all([
    sql("select id, name, email, notes from clients order by name, id"),
    sql(
      `select jobs.id, jobs.title, jobs.status, jobs.deposit_cleared, jobs.balance_cleared, clients.name as client_name
       from jobs join clients on clients.id = jobs.client_id
       order by jobs.id desc`,
    ),
  ]);

  return (
    <>
      <h1>Clients and jobs</h1>
      <p className="muted">Each website job is {dollars(DEPOSIT_CENTS)} to start and {dollars(BALANCE_CENTS)} on delivery.</p>
      {query.e === "1" ? <p>Check the form and try again.</p> : null}
      {query.e === "2" ? <p>Remove that client's jobs before removing the client.</p> : null}

      <form className="card stack" method="post" action="/api/clients">
        <h2>Add a client</h2>
        <div className="row">
          <label>Name<input name="name" required maxLength={200} /></label>
          <label>Email<input name="email" type="email" maxLength={200} /></label>
        </div>
        <label>Notes<textarea name="notes" rows={2} maxLength={2000} /></label>
        <button type="submit">Add client</button>
      </form>

      {clients.length === 0 ? <p className="empty">No clients yet.</p> : (
        <table>
          <thead><tr><th>Client</th><th>Email</th><th>Notes</th><th></th></tr></thead>
          <tbody>
            {clients.map((client) => (
              <tr key={client.id}>
                <td data-label="Client">{client.name}</td>
                <td data-label="Email">{client.email}</td>
                <td data-label="Notes" className="note">{client.notes}</td>
                <td>
                  <form method="post" action="/api/clients">
                    <input type="hidden" name="action" value="delete" />
                    <input type="hidden" name="id" value={client.id} />
                    <button type="submit">Remove</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <form className="card stack" method="post" action="/api/jobs">
        <h2>Add a website job</h2>
        {clients.length === 0 ? <p className="muted">Add a client first.</p> : (
          <div className="row">
            <label>Client
              <select name="client_id" required defaultValue="">
                <option value="" disabled>Choose</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>{client.name}</option>
                ))}
              </select>
            </label>
            <label>Title<input name="title" required maxLength={200} defaultValue="One-page website" /></label>
            <button type="submit">Add job</button>
          </div>
        )}
      </form>

      {jobs.length === 0 ? <p className="empty">No jobs yet.</p> : (
        <div className="stack">
          {jobs.map((job) => (
            <form key={job.id} className="card stack" method="post" action="/api/job-update">
              <strong>{job.client_name}</strong>
              <span>{job.title}</span>
              <input type="hidden" name="id" value={job.id} />
              <div className="row">
                <label>Status
                  <select name="status" defaultValue={job.status}>
                    <option value="open">open</option>
                    <option value="done">done</option>
                  </select>
                </label>
                <label className="check">
                  <input type="hidden" name="deposit_cleared" value="0" />
                  <input type="checkbox" name="deposit_cleared" value="1" defaultChecked={flag(job.deposit_cleared)} />
                  $150 deposit cleared
                </label>
                <label className="check">
                  <input type="hidden" name="balance_cleared" value="0" />
                  <input type="checkbox" name="balance_cleared" value="1" defaultChecked={flag(job.balance_cleared)} />
                  $150 balance cleared
                </label>
                <button type="submit">Save</button>
              </div>
              <button type="submit" name="action" value="delete">Remove job</button>
            </form>
          ))}
        </div>
      )}
    </>
  );
}
