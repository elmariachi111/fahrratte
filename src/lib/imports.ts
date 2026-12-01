import { getDb, schema } from "./db";
import { newId } from "./ids";
import { cleanPackageSchema } from "./clean/schema";

/** Validates a clean-import package and stores its routes. Rejects anything else. */
export async function storeCleanPackage(ownerId: string, input: unknown) {
  const parsed = cleanPackageSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, error: "not a valid clean-import package", issues: parsed.error.issues.slice(0, 10) };
  }
  const pkg = parsed.data;
  const db = getDb();
  const importId = newId("imp");
  await db.insert(schema.imports).values({
    id: importId,
    ownerId,
    source: pkg.source,
    cleanerName: pkg.cleaner.name,
    cleanerVersion: pkg.cleaner.version,
    itemCount: pkg.items.length,
  });
  const routes = pkg.items.map((item) => ({
    id: newId("route"),
    ownerId,
    importId,
    name: item.name,
    distanceKm: item.distanceKm,
    geometry: item.geometry,
  }));
  await db.insert(schema.routes).values(routes);
  return { ok: true as const, importId, routeIds: routes.map((r) => r.id) };
}
