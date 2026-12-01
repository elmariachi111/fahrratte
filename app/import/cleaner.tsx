"use client";
import { useState } from "react";
import { cleanGpxFiles } from "@/lib/clean/clean";
import type { CleanPackage } from "@/lib/clean/schema";

export function Cleaner() {
  const [zone, setZone] = useState(500);
  const [pkg, setPkg] = useState<CleanPackage | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [status, setStatus] = useState("");

  async function onFiles(files: FileList | null) {
    if (!files) return;
    const read = await Promise.all(
      Array.from(files).map(async (f) => ({ name: f.name, text: await f.text() })),
    );
    const result = cleanGpxFiles(read, { privacyZoneMeters: zone });
    setPkg(result.pkg.items.length ? result.pkg : null);
    setSkipped(result.skipped);
    setStatus("");
  }

  async function upload() {
    if (!pkg) return;
    setStatus("Uploading the clean package…");
    const res = await fetch("/api/imports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pkg),
    });
    setStatus(res.ok ? "Imported. Your routes are listed on your page (Me), ready to attach to a ride." : `Rejected (${res.status}).`);
    if (res.ok) setPkg(null);
  }

  return (
    <div className="stack" style={{ display: "grid", gap: 12 }}>
      <label>
        Privacy zone: cut this many metres off the start and the end
        <input type="number" min={0} max={5000} step={100} value={zone} onChange={(e) => setZone(Number(e.target.value))} />
      </label>
      <label>
        GPX files (from Komoot, Strava, Garmin, …)
        <input type="file" accept=".gpx,application/gpx+xml" multiple onChange={(e) => onFiles(e.target.files)} />
      </label>
      {skipped.length > 0 && <p className="muted">Skipped (too short after trimming): {skipped.join(", ")}</p>}
      {pkg && (
        <div className="card">
          <p>Ready to send, cleaned on this device:</p>
          <ul>
            {pkg.items.map((r, i) => (
              <li key={i}>
                {r.name}: {r.distanceKm} km, {r.geometry.coordinates.length} points
              </li>
            ))}
          </ul>
          <button onClick={upload}>Send clean package</button>
        </div>
      )}
      {status && <p>{status}</p>}
    </div>
  );
}
