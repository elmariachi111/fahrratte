// MapLibre runs its tile parser in a Web Worker that it loads from next to its
// own bundle. Next.js bundles MapLibre into a chunk where that file doesn't
// exist, so we serve the worker from /public and point MapLibre at it
// (see app/components/map.tsx). Runs after every `npm install`.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const dist = join(dirname(require.resolve("maplibre-gl/package.json")), "dist");
mkdirSync("public/maplibre", { recursive: true });
copyFileSync(join(dist, "maplibre-gl-worker.mjs"), "public/maplibre/maplibre-gl-worker.mjs");
console.log("copied maplibre-gl-worker.mjs to public/maplibre/");
