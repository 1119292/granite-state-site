export const dynamic = "force-dynamic";

export default async function Page({ searchParams }) {
  const query = await searchParams;
  const sent = query.sent;
  return (
    <main>
      <p className="eyebrow">Granite State Automation</p>
      <h1>Send an inquiry</h1>
      <p>This note goes to the Granite State Automation office. The company site stays at{" "}
        <a href="https://granite-state-automation.onrender.com">granite-state-automation.onrender.com</a>.
      </p>
      {sent === "1" ? <p className="card">Sent. It is in the Granite State Automation inbox.</p> : null}
      {sent === "0" ? <p className="card">Could not send that. Check the name, email, and message.</p> : null}
      {sent === "2" ? (
        <p className="card">
          Too many messages from this network. Wait an hour, or email{" "}
          <a href="mailto:19fkr3wm+granitestate@mail.grokbot.com">19fkr3wm+granitestate@mail.grokbot.com</a>.
        </p>
      ) : null}
      <form method="post" action="/api/inquiries">
        <label>Name<input name="name" required maxLength={200} autoComplete="name" /></label>
        <label>Email<input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
        <label>Message<textarea name="message" required maxLength={5000} rows={6} /></label>
        <label className="trap">
          Company website
          <input name="company_website" tabIndex={-1} autoComplete="off" />
        </label>
        <button type="submit">Send</button>
      </form>
      <p>Or email <a href="mailto:19fkr3wm+granitestate@mail.grokbot.com">19fkr3wm+granitestate@mail.grokbot.com</a>.</p>
      <footer>© 2026 Granite State Automation, Derry, New Hampshire.</footer>
    </main>
  );
}
