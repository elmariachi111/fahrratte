"use client";
/**
 * Maps without Google: MapLibre GL with OpenFreeMap vector tiles. No API key,
 * no tracking cookies. MapLibre is loaded only in the browser.
 */
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { Map as MlMap, Marker as MlMarker } from "maplibre-gl";

const STYLE = "https://tiles.openfreemap.org/styles/liberty";

export type MapPin = { id: string; lat: number; lng: number; title: string; subtitle?: string; href?: string };
export type MapLine = { id: string; coordinates: [number, number][]; title?: string; href?: string };
type Centre = { lat: number; lng: number; zoom: number };

let workerConfigured = false;

function useMap(container: React.RefObject<HTMLDivElement | null>, centre: Centre) {
  const [map, setMap] = useState<{ ml: typeof import("maplibre-gl"); map: MlMap } | null>(null);
  useEffect(() => {
    let cancelled = false;
    let instance: MlMap | undefined;
    import("maplibre-gl").then((ml) => {
      if (cancelled || !container.current) return;
      if (!workerConfigured) {
        // Served from /public by scripts/copy-maplibre-worker.mjs; the bundled default URL doesn't exist.
        ml.setWorkerUrl(`/maplibre/maplibre-gl-worker.mjs?v=${ml.getVersion()}`);
        workerConfigured = true;
      }
      instance = new ml.Map({ container: container.current, style: STYLE, center: [centre.lng, centre.lat], zoom: centre.zoom });
      instance.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      // Markers and camera moves don't need the style, so hand the map out right away.
      setMap({ ml, map: instance });
    });
    return () => {
      cancelled = true;
      instance?.remove();
    };
    // The centre only matters for the first paint.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return map;
}

/** Runs `fn` once the style is ready (sources and layers need it). */
function whenStyleReady(map: MlMap, fn: () => void) {
  if (map.isStyleLoaded()) fn();
  else map.once("load", fn);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Ride meeting points and route lines. */
export function RideMap({
  pins,
  lines = [],
  centre,
  small = false,
}: {
  pins: MapPin[];
  lines?: MapLine[];
  centre: Centre;
  small?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const m = useMap(box, centre);

  useEffect(() => {
    if (!m) return;
    const { ml, map } = m;
    const markers = pins.map((p) => {
      const html = `<strong>${p.href ? `<a href="${esc(p.href)}">${esc(p.title)}</a>` : esc(p.title)}</strong>${
        p.subtitle ? `<br><span>${esc(p.subtitle)}</span>` : ""
      }`;
      return new ml.Marker({ color: "#1f7a4d" })
        .setLngLat([p.lng, p.lat])
        .setPopup(new ml.Popup({ offset: 24 }).setHTML(html))
        .addTo(map);
    });
    const sourceId = "routes";
    const data = {
      type: "FeatureCollection" as const,
      features: lines.map((l) => ({
        type: "Feature" as const,
        properties: { id: l.id, href: l.href ?? "" },
        geometry: { type: "LineString" as const, coordinates: l.coordinates },
      })),
    };
    let removed = false;
    if (lines.length) {
      whenStyleReady(map, () => {
        if (removed || map.getSource(sourceId)) return;
        map.addSource(sourceId, { type: "geojson", data });
        map.addLayer({
          id: "route-lines",
          type: "line",
          source: sourceId,
          paint: { "line-color": "#c2410c", "line-width": 4, "line-opacity": 0.8 },
        });
        if (lines.some((l) => l.href)) {
          map.on("click", "route-lines", (e) => {
            const href = e.features?.[0]?.properties?.href;
            if (typeof href === "string" && href.startsWith("/")) location.assign(href);
          });
          map.on("mouseenter", "route-lines", () => (map.getCanvas().style.cursor = "pointer"));
          map.on("mouseleave", "route-lines", () => (map.getCanvas().style.cursor = ""));
        }
      });
    }
    const all: [number, number][] = [...pins.map((p) => [p.lng, p.lat] as [number, number]), ...lines.flatMap((l) => l.coordinates)];
    if (all.length > 1) {
      const bounds = all.reduce((b, c) => b.extend(c), new ml.LngLatBounds(all[0], all[0]));
      map.fitBounds(bounds, { padding: 40, maxZoom: 14, duration: 0 });
    } else if (all.length === 1) {
      map.jumpTo({ center: all[0], zoom: 13 });
    }
    return () => {
      removed = true;
      markers.forEach((mk) => mk.remove());
      if (map.isStyleLoaded()) {
        if (map.getLayer("route-lines")) map.removeLayer("route-lines");
        if (map.getSource(sourceId)) map.removeSource(sourceId);
      }
    };
  }, [m, pins, lines]);

  return <div ref={box} className={small ? "map small" : "map"} aria-label="Map" />;
}

/**
 * Lets a host drop a pin for the meeting point. Writes to two hidden inputs
 * (`meetingLat`, `meetingLng`) inside the surrounding form.
 */
export function PinPicker({ centre, initial }: { centre: Centre; initial?: { lat: number; lng: number } }) {
  const box = useRef<HTMLDivElement>(null);
  const m = useMap(box, initial ? { ...initial, zoom: 14 } : centre);
  const [pin, setPin] = useState(initial ?? null);
  const marker = useRef<MlMarker | null>(null);

  useEffect(() => {
    if (!m) return;
    const { ml, map } = m;
    const place = (lng: number, lat: number) => {
      const rounded = { lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5 };
      setPin(rounded);
      if (!marker.current) {
        marker.current = new ml.Marker({ color: "#1f7a4d", draggable: true }).setLngLat([lng, lat]).addTo(map);
        marker.current.on("dragend", () => {
          const p = marker.current!.getLngLat();
          place(p.lng, p.lat);
        });
      } else marker.current.setLngLat([lng, lat]);
    };
    if (initial) place(initial.lng, initial.lat);
    map.on("click", (e) => place(e.lngLat.lng, e.lngLat.lat));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m]);

  return (
    <div>
      <div ref={box} className="map small" aria-label="Pick the meeting point" />
      <input type="hidden" name="meetingLat" value={pin?.lat ?? ""} />
      <input type="hidden" name="meetingLng" value={pin?.lng ?? ""} />
      <div className="row muted">
        {pin ? (
          <>
            Pin at {pin.lat.toFixed(4)}, {pin.lng.toFixed(4)}.
            <button
              type="button"
              className="secondary"
              onClick={() => {
                marker.current?.remove();
                marker.current = null;
                setPin(null);
              }}
            >
              Remove pin
            </button>
          </>
        ) : (
          "Click the map to pin the meeting point (optional, but it puts your ride on the map)."
        )}
      </div>
    </div>
  );
}
