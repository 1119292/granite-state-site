import InstallApp from "../components/install";
import { viewer } from "../lib/auth";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Granite State Office",
  description: "Office for Granite State Automation",
  manifest: "/manifest.webmanifest",
  robots: { index: false, follow: false },
  icons: { icon: "/icon-192.png" },
};

export const viewport = { themeColor: "#1c2421", width: "device-width", initialScale: 1 };

const LINKS = [
  ["/", "Dashboard"],
  ["/inquiries", "Inquiries"],
  ["/jobs", "Jobs"],
  ["/ledger", "Ledger"],
  ["/connect", "Contractor Connect"],
];

export default async function RootLayout({ children }) {
  const who = await viewer();
  return (
    <html lang="en">
      <body>
        {who ? (
          <>
            <header>
              <div>
                <p className="eyebrow">Granite State Automation</p>
                <strong>Office</strong>
              </div>
              <p className="who">{who.name || "Signed in"}</p>
              <InstallApp />
            </header>
            <nav>
              {LINKS.map(([href, label]) => (
                <a key={href} href={href}>
                  {label}
                </a>
              ))}
            </nav>
          </>
        ) : null}
        <main>{children}</main>
      </body>
    </html>
  );
}
