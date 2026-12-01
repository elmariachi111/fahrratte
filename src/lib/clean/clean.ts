import { trackLength, haversine, type Point } from "./geo";
import { parseGpx } from "./gpx";
import {
  CLEAN_FORMAT,
  CLEAN_FORMAT_VERSION,
  type CleanPackage,
  type CleanRoute,
} from "./schema";

export const CLEANER_NAME = "fahrratte-clean";
export const CLEANER_VERSION = "0.1.0";

export type CleanOptions = {
  /** Metres cut from the start and the end of every track. Default 500. */
  privacyZoneMeters?: number;
  /** Keep per-point timestamps. Default false: only the start day is kept. */
  keepTimes?: boolean;
  /** Round coordinates to this many decimals (5 ≈ 1 m). Default 5. */
  precision?: number;
};

/** Drops points within `meters` of the start and of the end, by path length. */
export function cutPrivacyZones(points: Point[], meters: number): Point[] {
  if (meters <= 0 || points.length < 2) return points;
  const total = trackLength(points);
  if (total <= 2 * meters) return [];
  let fromStart = 0;
  let first = 0;
  while (first < points.length - 1 && fromStart < meters) {
    fromStart += haversine(points[first], points[first + 1]);
    first++;
  }
  let fromEnd = 0;
  let last = points.length - 1;
  while (last > first && fromEnd < meters) {
    fromEnd += haversine(points[last - 1], points[last]);
    last--;
  }
  return points.slice(first, last + 1);
}

const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;

export function cleanPoints(points: Point[], options: CleanOptions = {}): CleanRoute | null {
  const { privacyZoneMeters = 500, keepTimes = false, precision = 5 } = options;
  const kept = cutPrivacyZones(points, privacyZoneMeters);
  if (kept.length < 2) return null;
  const coordinates = kept.map((p): [number, number] | [number, number, number] =>
    p.ele === undefined
      ? [round(p.lon, precision), round(p.lat, precision)]
      : [round(p.lon, precision), round(p.lat, precision), round(p.ele, 1)],
  );
  const startTime = kept.find((p) => p.time)?.time;
  return {
    kind: "route",
    name: "Untitled route",
    distanceKm: round(trackLength(kept) / 1000, 2),
    geometry: { type: "LineString", coordinates },
    ...(startTime ? { day: startTime.slice(0, 10) } : {}),
    ...(keepTimes ? { times: kept.map((p) => p.time ?? null) } : {}),
  };
}

/** GPX text in, clean-import package out. Runs entirely where it is called. */
export function cleanGpxFiles(
  files: { name: string; text: string }[],
  options: CleanOptions & { source?: CleanPackage["source"] } = {},
): { pkg: CleanPackage; skipped: string[] } {
  const items: CleanRoute[] = [];
  const skipped: string[] = [];
  for (const file of files) {
    const parsed = parseGpx(file.text);
    const route = cleanPoints(parsed.points, options);
    if (!route) {
      skipped.push(file.name);
      continue;
    }
    route.name = (parsed.name || file.name.replace(/\.gpx$/i, "")).slice(0, 120);
    items.push(route);
  }
  return {
    pkg: {
      format: CLEAN_FORMAT,
      version: CLEAN_FORMAT_VERSION,
      cleaner: { name: CLEANER_NAME, version: CLEANER_VERSION },
      source: options.source ?? "gpx",
      privacyZoneMeters: options.privacyZoneMeters ?? 500,
      createdAt: new Date().toISOString(),
      items,
    },
    skipped,
  };
}
