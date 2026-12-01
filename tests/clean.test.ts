import { describe, expect, it } from "vitest";
import { cleanGpxFiles, cutPrivacyZones } from "@/lib/clean/clean";
import { trackLength, type Point } from "@/lib/clean/geo";
import { parseGpx } from "@/lib/clean/gpx";
import { cleanPackageSchema } from "@/lib/clean/schema";

// A straight 5 km line eastwards along latitude 52.5 (Berlin), one point every ~100 m.
const line: Point[] = Array.from({ length: 51 }, (_, i) => ({
  lat: 52.5,
  lon: 13.4 + i * 0.001477,
  ele: 40,
  time: new Date(Date.UTC(2026, 5, 1, 8, 0, i * 20)).toISOString(),
}));

function gpx(points: Point[], extra = "") {
  return `<?xml version="1.0"?><gpx><metadata><author><name>Jane Real-Name</name></author></metadata>
  <trk><name>Morning loop</name><trkseg>${points
    .map(
      (p) =>
        `<trkpt lat="${p.lat}" lon="${p.lon}"><ele>${p.ele}</ele><time>${p.time}</time><extensions><hr>142</hr></extensions></trkpt>`,
    )
    .join("")}</trkseg></trk>${extra}</gpx>`;
}

describe("parseGpx", () => {
  it("reads track points with elevation and time", () => {
    const parsed = parseGpx(gpx(line));
    expect(parsed.name).toBe("Morning loop");
    expect(parsed.points).toHaveLength(51);
    expect(parsed.points[0]).toMatchObject({ lat: 52.5, lon: 13.4, ele: 40 });
  });

  it("falls back to route points", () => {
    const xml = `<gpx><rte><name>Planned</name><rtept lat="52.5" lon="13.4"/><rtept lat="52.51" lon="13.41"/></rte></gpx>`;
    expect(parseGpx(xml).points).toHaveLength(2);
  });

  it("ignores invalid coordinates", () => {
    const xml = `<gpx><trk><trkseg><trkpt lat="999" lon="13"/><trkpt lat="52" lon="13"/></trkseg></trk></gpx>`;
    expect(parseGpx(xml).points).toHaveLength(1);
  });
});

describe("cutPrivacyZones", () => {
  it("removes about 500 m at each end", () => {
    const total = trackLength(line);
    const kept = cutPrivacyZones(line, 500);
    expect(trackLength(kept)).toBeGreaterThan(total - 1200);
    expect(trackLength(kept)).toBeLessThan(total - 900);
    expect(kept[0].lon).toBeGreaterThan(line[0].lon);
    expect(kept.at(-1)!.lon).toBeLessThan(line.at(-1)!.lon);
  });

  it("drops tracks shorter than both zones together", () => {
    expect(cutPrivacyZones(line.slice(0, 8), 500)).toEqual([]);
  });
});

describe("cleanGpxFiles", () => {
  it("produces a valid package without times, names of people or sensor data", () => {
    const { pkg, skipped } = cleanGpxFiles([{ name: "a.gpx", text: gpx(line) }]);
    expect(skipped).toEqual([]);
    expect(cleanPackageSchema.safeParse(pkg).success).toBe(true);
    const json = JSON.stringify(pkg);
    expect(json).not.toContain("Jane");
    expect(json).not.toContain("142");
    expect(json).not.toContain("T08:");
    expect(pkg.items[0].day).toBe("2026-06-01");
    expect(pkg.items[0].name).toBe("Morning loop");
  });

  it("skips files that are too short", () => {
    const { pkg, skipped } = cleanGpxFiles([{ name: "short.gpx", text: gpx(line.slice(0, 5)) }]);
    expect(pkg.items).toHaveLength(0);
    expect(skipped).toEqual(["short.gpx"]);
  });
});

describe("cleanPackageSchema", () => {
  const { pkg } = cleanGpxFiles([{ name: "a.gpx", text: gpx(line) }]);

  it("rejects unknown top-level fields", () => {
    expect(cleanPackageSchema.safeParse({ ...pkg, followers: ["bob"] }).success).toBe(false);
  });

  it("rejects unknown fields on items", () => {
    const items = [{ ...pkg.items[0], heartRate: [140, 150] }];
    expect(cleanPackageSchema.safeParse({ ...pkg, items }).success).toBe(false);
  });

  it("rejects a raw GPX string", () => {
    expect(cleanPackageSchema.safeParse(gpx(line)).success).toBe(false);
  });
});
