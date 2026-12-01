/**
 * Links to routes on other platforms (Komoot, Strava, …). Fahrratte points to
 * them instead of copying them: people keep planning where they like, and
 * nobody has to join a commercial platform to see a ride.
 */
const PLATFORMS: { host: RegExp; name: string }[] = [
  { host: /(^|\.)komoot\.(com|de)$/, name: "Komoot" },
  { host: /(^|\.)strava\.(com|app\.link)$/, name: "Strava" },
  { host: /(^|\.)ridewithgps\.com$/, name: "Ride with GPS" },
  { host: /(^|\.)garmin\.com$/, name: "Garmin Connect" },
  { host: /(^|\.)bikemap\.net$/, name: "Bikemap" },
  { host: /(^|\.)outdooractive\.com$/, name: "Outdooractive" },
  { host: /(^|\.)brouter\.de$/, name: "BRouter" },
  { host: /(^|\.)cycle\.travel$/, name: "cycle.travel" },
  { host: /(^|\.)openstreetmap\.org$/, name: "OpenStreetMap" },
  { host: /(^|\.)google\.[a-z.]+$|^maps\.app\.goo\.gl$|^goo\.gl$/, name: "Google Maps" },
];

/** Accepts any https link; returns null for anything else. */
export function parseRouteUrl(raw: string): URL | null {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" ? u : null;
  } catch {
    return null;
  }
}

/** "Komoot", "Strava", … or the bare host name for other sites. */
export function routePlatformName(url: string): string {
  const u = parseRouteUrl(url);
  if (!u) return "the web";
  const host = u.hostname.toLowerCase();
  return PLATFORMS.find((p) => p.host.test(host))?.name ?? host.replace(/^www\./, "");
}
