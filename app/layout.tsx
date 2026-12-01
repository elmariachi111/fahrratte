import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fahrratte",
  description: "Gemeinsam Rad fahren in Berlin, Brandenburg und MV. Ride together.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>
        <header className="site">
          <Link className="brand" href="/">Fahrratte</Link>
          <nav>
            <Link href="/rides/new">Announce a ride</Link>
            <Link href="/import">Import a route</Link>
            <Link href="/me">Me</Link>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
