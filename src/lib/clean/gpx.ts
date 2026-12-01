import type { Point } from "./geo";

/**
 * Minimal GPX reader that runs the same in the browser, Node and an agent
 * sandbox (no DOM needed). Reads track points, falling back to route points.
 * Everything else in the file (names of other people, extensions, heart rate,
 * device data) is ignored by construction.
 */
export type ParsedGpx = { name?: string; points: Point[] };

const POINT_RE = /<(trkpt|rtept)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/g;
const ATTR_RE = (name: string) => new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`);
const TAG_RE = (name: string) => new RegExp(`<${name}>([^<]*)</${name}>`);

export function parseGpx(xml: string): ParsedGpx {
  const byKind: Record<string, Point[]> = { trkpt: [], rtept: [] };
  for (const m of xml.matchAll(POINT_RE)) {
    const [, kind, attrs, body = ""] = m;
    const lat = Number(ATTR_RE("lat").exec(attrs)?.[1]);
    const lon = Number(ATTR_RE("lon").exec(attrs)?.[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) continue;
    const point: Point = { lat, lon };
    const ele = Number(TAG_RE("ele").exec(body)?.[1]);
    if (Number.isFinite(ele)) point.ele = ele;
    const time = TAG_RE("time").exec(body)?.[1]?.trim();
    if (time && !Number.isNaN(Date.parse(time))) point.time = new Date(time).toISOString();
    byKind[kind].push(point);
  }
  const points = byKind.trkpt.length > 0 ? byKind.trkpt : byKind.rtept;
  const name = /<(?:trk|rte)>\s*<name>([^<]{1,200})<\/name>/.exec(xml)?.[1]?.trim();
  return { name, points };
}
