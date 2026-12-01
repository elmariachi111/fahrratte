"use client";
import { useState } from "react";
import { cleanGpxFiles } from "@/lib/clean/clean";
import type { CleanPackage } from "@/lib/clean/schema";

type RouteOption = { id: string; name: string; distanceKm: number };

const SOURCES: { value: CleanPackage["source"]; label: string }[] = [
  { value: "komoot", label: "Komoot (GPX export)" },
  { value: "strava", label: "Strava route (GPX export)" },
  { value: "garmin", label: "Garmin Connect (GPX)" },
  { value: "gpx", label: "Other GPX file" },
];

/**
 * Pick one of your routes, or import a GPX file right here (UC4). The file is
 * cleaned in the browser with the same cleaner as /import; only the clean
 * package reaches the server. Writes the chosen route id to `routeId`.
 */
export function RoutePicker({ routes: initial, initialRouteId }: { routes: RouteOption[]; initialRouteId?: string }) {
  const [routes, setRoutes] = useState(initial);
  const [routeId, setRouteId] = useState(initialRouteId ?? "");
  const [source, setSource] = useState<CleanPackage["source"]>("komoot");
  const [zone, setZone] = useState(500);
  const [status, setStatus] = useState("");

  async function onFile(file: File | undefined) {
    if (!file) return;
    setStatus("Cleaning on this device…");
    const { pkg, skipped } = cleanGpxFiles([{ name: file.name, text: await file.text() }], {
      privacyZoneMeters: zone,
      source,
    });
    if (!pkg.items.length) {
      setStatus(skipped.length ? "That route is too short after trimming." : "No track found in that file.");
      return;
    }
    setStatus("Uploading the cleaned route…");
    const res = await fetch("/api/imports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pkg),
    });
    if (!res.ok) {
      setStatus(`The server rejected it (${res.status}).`);
      return;
    }
    const body = (await res.json()) as { routeIds: string[] };
    const added = pkg.items.map((r, i) => ({ id: body.routeIds[i], name: r.name, distanceKm: r.distanceKm }));
    setRoutes((rs) => [...added, ...rs]);
    setRouteId(added[0].id);
    setStatus(`Imported "${added[0].name}", ${added[0].distanceKm} km. It's attached to this ride.`);
  }

  return (
    <fieldset className="stack">
      <legend>Or show the route on the map here (optional)</legend>
      <label>
        Use one of your routes
        <select name="routeId" value={routeId} onChange={(e) => setRouteId(e.target.value)}>
          <option value="">No route</option>
          {routes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} ({r.distanceKm} km)
            </option>
          ))}
        </select>
      </label>
      <div className="filters">
        <label>
          …or import from
          <select value={source} onChange={(e) => setSource(e.target.value as CleanPackage["source"])}>
            {SOURCES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>
        <label>
          Trim start and end
          <select value={zone} onChange={(e) => setZone(Number(e.target.value))}>
            <option value={500}>500 m (recorded ride)</option>
            <option value={200}>200 m</option>
            <option value={0}>Keep all (planned route)</option>
          </select>
        </label>
        <label>
          GPX file
          <input type="file" accept=".gpx,application/gpx+xml" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
      </div>
      <p className="muted">
        Only needed if you want the line on Fahrratte's map. In Komoot or Strava, choose “Export GPX”. Times are
        dropped and the file is cleaned before it leaves your device.
      </p>
      {status && <p>{status}</p>}
    </fieldset>
  );
}
