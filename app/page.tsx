import Link from "next/link";
import { filtersFromSearchParams, listPublicRoutes, listUpcomingRides, routeLinesForRides, type RideSummary } from "@/lib/rides";
import { BIKE_TYPES, PACES, REGION_CENTRES, REGIONS, SURFACES, type Region } from "@/lib/vocab";
import { RideMap } from "./components/map";
import { routePlatformName } from "@/lib/route-links";

export const dynamic = "force-dynamic";

type SP = Record<string, string | string[] | undefined>;

const when = (d: Date) =>
  d.toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "full", timeStyle: "short" });

function hrefWith(sp: SP, patch: Record<string, string | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...sp, ...patch })) {
    if (v === undefined || v === "") continue;
    for (const x of Array.isArray(v) ? v : [v]) q.append(k, x);
  }
  const s = q.toString();
  return s ? `/?${s}` : "/";
}

export default async function Home({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const filters = filtersFromSearchParams(sp);
  const region: Region = filters.region ?? "berlin";
  const view = sp.view === "map" || sp.view === "routes" ? sp.view : "list";
  const f = { ...filters, region };
  const [rides, routes] = await Promise.all([
    view === "routes" ? Promise.resolve([] as RideSummary[]) : listUpcomingRides(f),
    view === "routes" ? listPublicRoutes() : Promise.resolve([]),
  ]);
  const rideLines = view === "map" ? await routeLinesForRides(rides.filter((r) => r.hasRoute).map((r) => r.id)) : [];
  // On the map, a ride without a pin is placed at the start of its route.
  const pinOf = (r: RideSummary) =>
    r.meetingLat !== null && r.meetingLng !== null
      ? { lat: r.meetingLat, lng: r.meetingLng, approx: false }
      : r.routeStart
        ? { lat: r.routeStart[1], lng: r.routeStart[0], approx: true }
        : null;
  const mapLines = rideLines.map((r) => ({ id: r.routeId + r.rideId, coordinates: r.geometry.coordinates }));
  const unmapped = rides.filter((r) => !pinOf(r));
  const chosen = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v : v ? [v] : []).flatMap((x) => x.split(","));
  };
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined)) ?? "";

  return (
    <>
      <h1>Rides in {REGIONS[region]}</h1>
      <p className="muted">
        Easy, friendly, no-drop by default. No points, no leaderboards. No account needed to look around. Agents can
        use this too: <code>/api/mcp</code>.
      </p>
      <div className="row">
        {(Object.keys(REGIONS) as Region[]).map((r) => (
          <Link key={r} href={hrefWith(sp, { region: r })} className="tag">
            {REGIONS[r]}
          </Link>
        ))}
      </div>

      <details className="card" open={Object.keys(filters).some((k) => k !== "region")}>
        <summary>Filter rides</summary>
        <form method="get" className="filters" style={{ marginTop: 12 }}>
          <input type="hidden" name="region" value={region} />
          <input type="hidden" name="view" value={view === "routes" ? "list" : view} />
          <label>From<input type="date" name="from" defaultValue={one("from")} /></label>
          <label>Until<input type="date" name="to" defaultValue={one("to")} /></label>
          <label>Min km<input type="number" name="minKm" min="0" max="500" defaultValue={one("minKm")} /></label>
          <label>Max km<input type="number" name="maxKm" min="1" max="500" defaultValue={one("maxKm")} /></label>
          <label>
            Pace
            <select name="pace" defaultValue={chosen("pace")[0] ?? ""}>
              <option value="">Any</option>
              {Object.entries(PACES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>
            Surface
            <select name="surface" defaultValue={chosen("surface")[0] ?? ""}>
              <option value="">Any</option>
              {Object.entries(SURFACES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>
            My bike
            <select name="bikeType" defaultValue={one("bikeType")}>
              <option value="">Any</option>
              {Object.entries(BIKE_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="check">
            <input type="checkbox" name="beginner" value="1" defaultChecked={one("beginner") === "1"} /> Beginner friendly
          </label>
          <div className="row">
            <button type="submit">Show rides</button>
            <Link href={hrefWith({}, { region, view })}>Clear</Link>
          </div>
        </form>
      </details>

      <nav className="tabs">
        <Link className={view === "list" ? "active" : ""} href={hrefWith(sp, { view: undefined })}>List</Link>
        <Link className={view === "map" ? "active" : ""} href={hrefWith(sp, { view: "map" })}>Map</Link>
        <Link className={view === "routes" ? "active" : ""} href={hrefWith(sp, { view: "routes" })}>Routes</Link>
      </nav>

      {view === "map" && (
        <>
          <RideMap
            centre={REGION_CENTRES[region]}
            lines={mapLines}
            pins={rides.flatMap((r) => {
              const pin = pinOf(r);
              return pin
                ? [{
                    id: r.id,
                    lat: pin.lat,
                    lng: pin.lng,
                    title: r.title,
                    subtitle: `${when(r.startsAt)} · ${r.meetingPoint}${pin.approx ? " (start of the route)" : ""}`,
                    href: `/rides/${r.id}`,
                  }]
                : [];
            })}
          />
          {unmapped.length > 0 && (
            <p className="muted">
              {unmapped.length} ride(s) have no pin or route yet; see the{" "}
              <Link href={hrefWith(sp, { view: undefined })}>list</Link>.
            </p>
          )}
        </>
      )}

      {view === "list" && rides.length === 0 && (
        <div className="card">
          No rides match. <Link href="/rides/new">Announce one</Link>.
        </div>
      )}
      {view === "list" &&
        rides.map((ride) => (
          <div className="card" key={ride.id}>
            <Link href={`/rides/${ride.id}`}>
              <strong>{ride.title}</strong>
            </Link>
            <div className="muted">
              {when(ride.startsAt)} · {ride.meetingPoint}
            </div>
            <div>
              {ride.beginnerFriendly && <span className="tag">beginner friendly</span>}
              {ride.noDrop && <span className="tag">no-drop</span>}
              <span className="tag">{PACES[ride.pace]}</span>
              <span className="tag">{SURFACES[ride.surface]}</span>
              {ride.distanceKm && <span className="tag">{ride.distanceKm} km</span>}
              {ride.hasRoute && <span className="tag">route on map</span>}
              {ride.routeUrl && <span className="tag">route on {routePlatformName(ride.routeUrl)}</span>}
              <span className="tag">
                {ride.going} going{ride.maxRiders ? ` of ${ride.maxRiders}` : ""}
              </span>
              <span className="muted">hosted by {ride.host}</span>
            </div>
          </div>
        ))}

      {view === "routes" && (
        <>
          <p className="muted">
            Routes members chose to share, across Berlin, Brandenburg and Mecklenburg-Vorpommern. Share your own from{" "}
            <Link href="/me#routes">your page</Link>.
          </p>
          {routes.length > 0 && (
            <RideMap
              centre={REGION_CENTRES[region]}
              pins={[]}
              lines={routes.map((r) => ({ id: r.routeId, coordinates: r.geometry.coordinates, href: `/routes/${r.routeId}` }))}
            />
          )}
          {routes.length === 0 && <div className="card">No public routes yet.</div>}
          {routes.map((r) => (
            <div className="card" key={r.routeId}>
              <Link href={`/routes/${r.routeId}`}><strong>{r.name}</strong></Link>, {r.distanceKm} km
              <div className="muted">shared by {r.owner}</div>
            </div>
          ))}
        </>
      )}
    </>
  );
}
