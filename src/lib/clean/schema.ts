import { z } from "zod";

/**
 * The clean-import package: the ONLY shape the server accepts for member
 * data imports. Every object is strict, so any field that is not on this
 * allow-list (followers, comments, heart rate, names of other people…)
 * makes the whole package fail validation.
 */
export const CLEAN_FORMAT = "fahrratte.clean-import";
export const CLEAN_FORMAT_VERSION = 1;

const coordinate = z.union([
  z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90), z.number()]),
]);

export const cleanRouteSchema = z
  .object({
    kind: z.literal("route"),
    name: z.string().min(1).max(120),
    distanceKm: z.number().nonnegative().max(2000),
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    times: z.array(z.string().datetime().nullable()).optional(),
    geometry: z
      .object({
        type: z.literal("LineString"),
        coordinates: z.array(coordinate).min(2).max(50_000),
      })
      .strict(),
  })
  .strict();

export const cleanPackageSchema = z
  .object({
    format: z.literal(CLEAN_FORMAT),
    version: z.literal(CLEAN_FORMAT_VERSION),
    cleaner: z.object({ name: z.string().max(60), version: z.string().max(30) }).strict(),
    source: z.enum(["gpx", "strava", "komoot", "garmin", "google", "apple", "other"]),
    privacyZoneMeters: z.number().int().min(0).max(5000),
    createdAt: z.string().datetime(),
    items: z.array(cleanRouteSchema).min(1).max(500),
  })
  .strict();

export type CleanRoute = z.infer<typeof cleanRouteSchema>;
export type CleanPackage = z.infer<typeof cleanPackageSchema>;
