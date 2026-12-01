import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { Cleaner } from "./cleaner";

export const dynamic = "force-dynamic";

export default async function ImportPage() {
  if (!(await getCurrentUser())) redirect("/signin");
  return (
    <>
      <h1>Import a route</h1>
      <p className="muted">
        Your files are cleaned here, in your browser. Only the cleaned route (no times, start and end cut
        off) is sent to Fahrratte. Prefer your own machine? Use the CLI: <code>npm run clean-export -- ride.gpx</code>.
      </p>
      <Cleaner />
    </>
  );
}
