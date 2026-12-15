import { viewer } from "../../lib/auth";

export const dynamic = "force-dynamic";

export default async function ConnectPage() {
  const who = await viewer();
  if (!who) return <p className="empty">Sign in with Grok Bot to use this office.</p>;

  return (
    <>
      <h1>Contractor Connect</h1>
      <section className="panel">
        <p>Contractor Connect is a division of Granite State Automation. It is free for New Hampshire homeowners to describe a job, which gets passed to local contractors.</p>
        <p>$25 per accepted lead, or $75 in total if it becomes a booked estimate (the $25 is credited). One fee per lead.</p>
        <p>
          <a href="https://contractor-connect-fsn9.onrender.com" target="_blank" rel="noopener noreferrer">
            Open Contractor Connect
          </a>
        </p>
      </section>
    </>
  );
}
