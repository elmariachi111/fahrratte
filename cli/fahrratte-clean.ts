/**
 * fahrratte-clean: turn GPX files into a clean-import package on your own
 * machine. Nothing is uploaded; upload the resulting JSON yourself at
 * /import or through the MCP tool `import_clean_package`.
 *
 *   npm run clean-export -- ride1.gpx ride2.gpx > clean.json
 *   npm run clean-export -- --privacy-zone 800 --source strava activities/*.gpx
 */
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { cleanGpxFiles } from "../src/lib/clean/clean";
import { cleanPackageSchema } from "../src/lib/clean/schema";

async function main() {
  const args = process.argv.slice(2);
  let privacyZoneMeters = 500;
  let source: "gpx" | "strava" | "komoot" | "garmin" | "google" | "apple" | "other" = "gpx";
  const paths: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--privacy-zone") privacyZoneMeters = Number(args[++i]);
    else if (args[i] === "--source") source = args[++i] as typeof source;
    else paths.push(args[i]);
  }
  if (paths.length === 0) {
    console.error("usage: fahrratte-clean [--privacy-zone METERS] [--source NAME] FILE.gpx…");
    process.exit(1);
  }
  const files = await Promise.all(
    paths.map(async (p) => ({ name: basename(p), text: await readFile(p, "utf8") })),
  );
  const { pkg, skipped } = cleanGpxFiles(files, { privacyZoneMeters, source });
  for (const s of skipped) console.error(`skipped ${s}: too short after cutting privacy zones`);
  if (pkg.items.length === 0) {
    console.error("nothing left to import");
    process.exit(2);
  }
  cleanPackageSchema.parse(pkg);
  process.stdout.write(JSON.stringify(pkg) + "\n");
  console.error(`clean package: ${pkg.items.length} route(s), privacy zone ${privacyZoneMeters} m`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
