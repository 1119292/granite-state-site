import { viewer } from "../../lib/auth";
import { fetchInquiries } from "../../lib/inquiries";

export const dynamic = "force-dynamic";

const STATUSES = ["new", "contacted", "won", "lost"];

export default async function InquiriesPage({ searchParams }) {
  const who = await viewer();
  if (!who) return <p className="empty">Sign in with Grok Bot to use this office.</p>;
  if (who.stage === "preview") return <p className="empty">This preview does not open office records.</p>;
  const query = await searchParams;
  const inbox = await fetchInquiries();

  return (
    <>
      <h1>Inquiries</h1>
      {query.e === "1" ? <p>That status was not saved.</p> : null}
      {!inbox.ok ? <p className="empty">{inboxNote(inbox.reason)}</p> : null}
      {inbox.ok && inbox.inquiries.length === 0 ? <p className="empty">No inquiries yet.</p> : null}
      {inbox.ok && inbox.inquiries.length > 0 ? (
        <table>
          <thead>
            <tr>
              <th>When</th>
              <th>From</th>
              <th>Message</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {inbox.inquiries.map((row) => (
              <tr key={row.id}>
                <td data-label="When">{String(row.created_at).slice(0, 10)}</td>
                <td data-label="From">
                  <div>{row.name}</div>
                  <a href={`mailto:${encodeURIComponent(row.email)}`}>{row.email}</a>
                </td>
                <td data-label="Message" className="note">{row.message}</td>
                <td data-label="Status">
                  <form method="post" action="/api/inquiry-status" className="stack">
                    <input type="hidden" name="id" value={row.id} />
                    <select name="status" defaultValue={row.status}>
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>{status}</option>
                      ))}
                    </select>
                    <button type="submit">Save</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </>
  );
}

function inboxNote(reason) {
  if (reason === "not_configured") {
    return "Inquiry inbox is not connected yet. Messages from the inquiry form will show up here once the service address and sync token are set.";
  }
  if (reason === "bad_url") return "The inquiry service address is not valid.";
  return "The inquiry service did not respond.";
}
