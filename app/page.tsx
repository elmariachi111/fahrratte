import Link from "next/link";
import { listUpcomingRides, PACES, REGIONS, type Region } from "@/lib/rides";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ region?: string }> }) {
  const { region: raw } = await searchParams;
  const region: Region = raw && raw in REGIONS ? (raw as Region) : "berlin";
  const rides = await listUpcomingRides({ region });
  return (
    <>
      <h1>Rides in {REGIONS[region]}</h1>
      <p className="muted">
        Easy, friendly, no-drop by default. No points, no leaderboards. Agents can use this too:{" "}
        <code>/api/mcp</code>.
      </p>
      <div className="row">
        {(Object.keys(REGIONS) as Region[]).map((r) => (
          <Link key={r} href={`/?region=${r}`} className="tag">
            {REGIONS[r]}
          </Link>
        ))}
      </div>
      {rides.length === 0 && (
        <div className="card">
          No rides announced yet. <Link href="/rides/new">Announce the first one</Link>.
        </div>
      )}
      {rides.map((ride) => (
        <div className="card" key={ride.id}>
          <Link href={`/rides/${ride.id}`}>
            <strong>{ride.title}</strong>
          </Link>
          <div className="muted">
            {ride.startsAt.toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "full", timeStyle: "short" })}{" "}
            · {ride.meetingPoint}
          </div>
          <div>
            {ride.beginnerFriendly && <span className="tag">beginner friendly</span>}
            {ride.noDrop && <span className="tag">no-drop</span>}
            <span className="tag">{PACES[ride.pace]}</span>
            {ride.distanceKm && <span className="tag">{ride.distanceKm} km</span>}
            <span className="tag">
              {ride.going} going{ride.maxRiders ? ` of ${ride.maxRiders}` : ""}
            </span>
            <span className="muted">hosted by {ride.host}</span>
          </div>
        </div>
      ))}
    </>
  );
}
