import { and, arrayContains, asc, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "./db";
import { newId } from "./ids";
import { parseRouteUrl } from "./route-links";
import { berlinLocalToDate } from "./time";
import { generateAgentToken } from "./tokens";
import {
  BIKE_TYPE_KEYS,
  PACE_KEYS,
  REGION_KEYS,
  SERVICE_AREA,
  SURFACE_KEYS,
  type BikeType,
  type Pace,
  type Region,
  type Surface,
} from "./vocab";

export { PACES, REGIONS, SURFACES, BIKE_TYPES } from "./vocab";
export type { Region } from "./vocab";

const inServiceArea = (lat: number, lng: number) =>
  lat >= SERVICE_AREA.minLat && lat <= SERVICE_AREA.maxLat && lng >= SERVICE_AREA.minLng && lng <= SERVICE_AREA.maxLng;

const rideFields = z.object({
    title: z.string().trim().min(3).max(120),
    description: z.string().trim().max(4000).default(""),
    region: z.enum(REGION_KEYS).default("berlin"),
    startsAt: z.coerce.date().refine((d) => d.getTime() > Date.now() - 60 * 60 * 1000, {
      message: "start time must be in the future",
    }),
    meetingPoint: z.string().trim().min(3).max(200),
    meetingLat: z.coerce.number().min(-90).max(90).optional(),
    meetingLng: z.coerce.number().min(-180).max(180).optional(),
    distanceKm: z.coerce.number().positive().max(500).optional(),
    pace: z.enum(PACE_KEYS).default("relaxed"),
    surface: z.enum(SURFACE_KEYS).default("paved"),
    bikeTypes: z.array(z.enum(BIKE_TYPE_KEYS)).max(BIKE_TYPE_KEYS.length).default([]),
    beginnerFriendly: z.boolean().default(true),
    noDrop: z.boolean().default(true),
    maxRiders: z.coerce.number().int().positive().max(500).optional(),
    visibility: z.enum(["public", "unlisted"]).default("public"),
    whatsappEventUrl: z
      .string()
      .url()
      .refine((u) => /^https:\/\/(chat\.whatsapp\.com|wa\.me|whatsapp\.com)\//.test(u), {
        message: "must be a WhatsApp link",
      })
      .optional(),
    routeId: z.string().optional(),
    routeUrl: z
      .string()
      .trim()
      .max(500)
      .refine((u) => parseRouteUrl(u) !== null, { message: "must be an https link" })
      .optional()
      .describe("link to the route on Komoot, Strava, Ride with GPS, … (optional)"),
});

type PinFields = { meetingLat?: number; meetingLng?: number };
const pinRules = <T extends z.ZodType<PinFields>>(schema: T) =>
  schema
    .refine((r) => (r.meetingLat === undefined) === (r.meetingLng === undefined), {
    message: "give both latitude and longitude, or neither",
    path: ["meetingLat"],
  })
  .refine((r) => r.meetingLat === undefined || inServiceArea(r.meetingLat, r.meetingLng!), {
    message: "the meeting point must be in Berlin, Brandenburg or Mecklenburg-Vorpommern",
    path: ["meetingLat"],
  });

export const newRideSchema = pinRules(rideFields);
export type NewRide = z.infer<typeof newRideSchema>;

export type RideSummary = {
  id: string;
  title: string;
  region: Region;
  startsAt: Date;
  meetingPoint: string;
  meetingLat: number | null;
  meetingLng: number | null;
  distanceKm: number | null;
  pace: Pace;
  surface: Surface;
  bikeTypes: BikeType[];
  beginnerFriendly: boolean;
  noDrop: boolean;
  host: string;
  going: number;
  maxRiders: number | null;
  hasRoute: boolean;
  routeUrl: string | null;
  /** First point of the attached route as [lng, lat], used as a map pin when the host set none. */
  routeStart: [number, number] | null;
};

/** Filters for browsing public rides (UC1). Every field is optional. */
export const rideFilterSchema = z.object({
  region: z.enum(REGION_KEYS).optional(),
  from: z.coerce.date().optional().describe("earliest start, ISO 8601"),
  to: z.coerce.date().optional().describe("latest start, ISO 8601"),
  minKm: z.coerce.number().nonnegative().max(500).optional(),
  maxKm: z.coerce.number().positive().max(500).optional(),
  pace: z.array(z.enum(PACE_KEYS)).optional(),
  surface: z.array(z.enum(SURFACE_KEYS)).optional(),
  bikeType: z.enum(BIKE_TYPE_KEYS).optional().describe("only rides that suit this bike (or any bike)"),
  beginnerFriendlyOnly: z.boolean().optional(),
  limit: z.coerce.number().int().positive().max(200).optional(),
});
export type RideFilter = z.infer<typeof rideFilterSchema>;

/** "2026-12-06" from a date input means that day in Berlin. */
function dayBoundary(v: string | undefined, time: string) {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  try {
    return berlinLocalToDate(`${v}T${time}`).toISOString();
  } catch {
    return undefined;
  }
}

/** Reads filters from URL search params (repeated keys or comma lists for multi-selects). */
export function filtersFromSearchParams(sp: Record<string, string | string[] | undefined>): RideFilter {
  const one = (k: string) => {
    const v = sp[k];
    const s = Array.isArray(v) ? v[0] : v;
    return s === undefined || s === "" ? undefined : s;
  };
  const many = (k: string) => {
    const v = sp[k];
    const list = (Array.isArray(v) ? v : v ? [v] : []).flatMap((x) => x.split(",")).filter(Boolean);
    return list.length ? list : undefined;
  };
  const parsed = rideFilterSchema.safeParse({
    region: one("region"),
    from: dayBoundary(one("from"), "00:00"),
    to: dayBoundary(one("to"), "23:59"),
    minKm: one("minKm"),
    maxKm: one("maxKm"),
    pace: many("pace"),
    surface: many("surface"),
    bikeType: one("bikeType"),
    beginnerFriendlyOnly: one("beginner") === "1" ? true : undefined,
  });
  return parsed.success ? parsed.data : {};
}

/** Upcoming public rides. Unlisted rides never show up here. */
export async function listUpcomingRides(f: RideFilter = {}) {
  const db = getDb();
  const r = schema.rides;
  const recent = new Date(Date.now() - 2 * 60 * 60 * 1000);
  const from = f.from && f.from > recent ? f.from : recent;
  const rows = await db
    .select({
      id: r.id,
      title: r.title,
      region: r.region,
      startsAt: r.startsAt,
      meetingPoint: r.meetingPoint,
      meetingLat: r.meetingLat,
      meetingLng: r.meetingLng,
      distanceKm: r.distanceKm,
      pace: r.pace,
      surface: r.surface,
      bikeTypes: r.bikeTypes,
      beginnerFriendly: r.beginnerFriendly,
      noDrop: r.noDrop,
      maxRiders: r.maxRiders,
      host: schema.user.name,
      going: sql<number>`(select count(*)::int from ${schema.rsvps} where ${schema.rsvps.rideId} = ${r.id} and ${schema.rsvps.status} = 'going')`,
      hasRoute: sql<boolean>`${r.routeId} is not null`,
      routeUrl: r.routeUrl,
      routeStart: sql<[number, number] | null>`(select ${schema.routes.geometry}->'coordinates'->0 from ${schema.routes} where ${schema.routes.id} = ${r.routeId})`,
    })
    .from(r)
    .innerJoin(schema.user, eq(schema.user.id, r.hostId))
    .where(
      and(
        eq(r.visibility, "public"),
        isNull(r.cancelledAt),
        gte(r.startsAt, from),
        f.to ? lte(r.startsAt, f.to) : undefined,
        f.region ? eq(r.region, f.region) : undefined,
        f.minKm !== undefined ? gte(r.distanceKm, f.minKm) : undefined,
        f.maxKm !== undefined ? lte(r.distanceKm, f.maxKm) : undefined,
        f.pace?.length ? inArray(r.pace, f.pace) : undefined,
        f.surface?.length ? inArray(r.surface, f.surface) : undefined,
        f.bikeType ? or(sql`cardinality(${r.bikeTypes}) = 0`, arrayContains(r.bikeTypes, [f.bikeType])) : undefined,
        f.beginnerFriendlyOnly ? eq(r.beginnerFriendly, true) : undefined,
      ),
    )
    .orderBy(asc(r.startsAt))
    .limit(f.limit ?? 100);
  return rows as RideSummary[];
}

export type RouteLine = { type: "LineString"; coordinates: [number, number][] };

/** Routes their owners marked public, newest first. */
export async function listPublicRoutes(opts: { limit?: number } = {}) {
  const rows = await getDb()
    .select({
      routeId: schema.routes.id,
      name: schema.routes.name,
      description: schema.routes.description,
      distanceKm: schema.routes.distanceKm,
      geometry: schema.routes.geometry,
      owner: schema.user.name,
      createdAt: schema.routes.createdAt,
    })
    .from(schema.routes)
    .innerJoin(schema.user, eq(schema.user.id, schema.routes.ownerId))
    .where(eq(schema.routes.isPublic, true))
    .orderBy(sql`${schema.routes.createdAt} desc`)
    .limit(opts.limit ?? 100);
  return rows as Array<Omit<(typeof rows)[number], "geometry"> & { geometry: RouteLine }>;
}

/** One route, if it is public or the viewer owns it, with the public rides that use it. */
export async function getRoute(id: string, viewerId?: string | null) {
  const db = getDb();
  const [row] = await db
    .select({ route: schema.routes, owner: schema.user.name })
    .from(schema.routes)
    .innerJoin(schema.user, eq(schema.user.id, schema.routes.ownerId))
    .where(eq(schema.routes.id, id))
    .limit(1);
  if (!row || (!row.route.isPublic && row.route.ownerId !== viewerId)) return null;
  const rides = await db
    .select({ id: schema.rides.id, title: schema.rides.title, startsAt: schema.rides.startsAt })
    .from(schema.rides)
    .where(and(eq(schema.rides.routeId, id), eq(schema.rides.visibility, "public"), isNull(schema.rides.cancelledAt)))
    .orderBy(sql`${schema.rides.startsAt} desc`)
    .limit(20);
  const { importId: _i, ...route } = row.route;
  return { ...route, geometry: route.geometry as RouteLine, owner: row.owner, rides };
}

/** Owner-only: make a route public or private again. */
export async function setRoutePublic(userId: string, routeId: string, isPublic: boolean) {
  const updated = await getDb()
    .update(schema.routes)
    .set({ isPublic })
    .where(and(eq(schema.routes.id, routeId), eq(schema.routes.ownerId, userId)))
    .returning({ id: schema.routes.id });
  if (!updated.length) throw new Error("route not found among your routes");
}

export const routeDetailsSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(4000).default(""),
});

/** Owner-only: rename a route or change its description. */
export async function updateRouteDetails(userId: string, routeId: string, input: unknown) {
  const details = routeDetailsSchema.parse(input);
  const updated = await getDb()
    .update(schema.routes)
    .set(details)
    .where(and(eq(schema.routes.id, routeId), eq(schema.routes.ownerId, userId)))
    .returning({ id: schema.routes.id });
  if (!updated.length) throw new Error("route not found among your routes");
  return details;
}

/** Route lines of the given rides (for drawing listed public rides on the map). */
export async function routeLinesForRides(rideIds: string[]) {
  if (!rideIds.length) return [];
  const rows = await getDb()
    .select({ rideId: schema.rides.id, routeId: schema.routes.id, geometry: schema.routes.geometry })
    .from(schema.rides)
    .innerJoin(schema.routes, eq(schema.routes.id, schema.rides.routeId))
    .where(and(inArray(schema.rides.id, rideIds), eq(schema.rides.visibility, "public")));
  return rows as Array<{ rideId: string; routeId: string; geometry: RouteLine }>;
}

/** Whether a viewer may see a ride: public, or host/rider, or holding the invite token. */
export function canView(
  ride: { visibility: "public" | "unlisted"; inviteToken: string | null; hostId: string; riders: { userId: string }[] },
  viewer: { userId?: string | null; invite?: string | null },
) {
  if (ride.visibility === "public") return true;
  if (viewer.userId && (ride.hostId === viewer.userId || ride.riders.some((x) => x.userId === viewer.userId))) return true;
  return !!viewer.invite && !!ride.inviteToken && viewer.invite === ride.inviteToken;
}

/** A ride with riders and route, or null if it doesn't exist or the viewer may not see it. */
export async function getRide(id: string, viewer: { userId?: string | null; invite?: string | null } = {}) {
  const db = getDb();
  const [ride] = await db
    .select({ ride: schema.rides, host: schema.user.name })
    .from(schema.rides)
    .innerJoin(schema.user, eq(schema.user.id, schema.rides.hostId))
    .where(eq(schema.rides.id, id))
    .limit(1);
  if (!ride) return null;
  const riders = await db
    .select({ handle: schema.user.name, status: schema.rsvps.status, userId: schema.rsvps.userId })
    .from(schema.rsvps)
    .innerJoin(schema.user, eq(schema.user.id, schema.rsvps.userId))
    .where(eq(schema.rsvps.rideId, id));
  const route = ride.ride.routeId
    ? (await db.select().from(schema.routes).where(eq(schema.routes.id, ride.ride.routeId)).limit(1))[0]
    : undefined;
  const full = { ...ride.ride, host: ride.host, riders, route: route ?? null };
  return canView(full, viewer) ? full : null;
}

export async function createRide(hostId: string, input: NewRide) {
  const db = getDb();
  if (input.routeId) {
    const [own] = await db
      .select({ id: schema.routes.id, distanceKm: schema.routes.distanceKm })
      .from(schema.routes)
      .where(and(eq(schema.routes.id, input.routeId), eq(schema.routes.ownerId, hostId)))
      .limit(1);
    if (!own) throw new Error("route not found among your routes");
    input = { ...input, distanceKm: input.distanceKm ?? Math.round(own.distanceKm * 10) / 10 };
  }
  const id = newId("ride");
  const inviteToken = input.visibility === "unlisted" ? generateAgentToken().slice(3, 27) : null;
  await db.insert(schema.rides).values({ id, hostId, ...input, inviteToken });
  await db.insert(schema.rsvps).values({ rideId: id, userId: hostId, status: "going" });
  return { id, inviteToken };
}

export async function setRsvp(
  rideId: string,
  userId: string,
  status: "going" | "maybe" | "none",
  invite?: string | null,
) {
  const db = getDb();
  const ride = await getRide(rideId, { userId, invite });
  if (!ride || ride.cancelledAt) throw new Error("ride not found");
  if (status === "none") {
    await db
      .delete(schema.rsvps)
      .where(and(eq(schema.rsvps.rideId, rideId), eq(schema.rsvps.userId, userId)));
    return;
  }
  const going = ride.riders.filter((x) => x.status === "going" && x.userId !== userId).length;
  if (status === "going" && ride.maxRiders && going >= ride.maxRiders) {
    throw new Error("this ride is full");
  }
  await db
    .insert(schema.rsvps)
    .values({ rideId, userId, status })
    .onConflictDoUpdate({ target: [schema.rsvps.rideId, schema.rsvps.userId], set: { status } });
}

/** Same as newRideSchema, but JSON-Schema friendly for agents (dates as ISO strings). */
export const agentRideSchema = rideFields.omit({ startsAt: true }).extend({
  startsAt: z.iso.datetime({ offset: true }).describe("ISO 8601 with offset, e.g. 2026-12-06T10:00:00+01:00"),
  distanceKm: z.number().positive().max(500).optional(),
  maxRiders: z.number().int().positive().max(500).optional(),
  meetingLat: z.number().min(-90).max(90).optional().describe("meeting point latitude (WGS84), optional"),
  meetingLng: z.number().min(-180).max(180).optional().describe("meeting point longitude (WGS84), optional"),
  visibility: z
    .enum(["public", "unlisted"])
    .default("public")
    .describe("unlisted: only people with the invite link can see and join"),
});

export function agentRideToNewRide(input: z.infer<typeof agentRideSchema>): NewRide {
  return newRideSchema.parse({ ...input, startsAt: new Date(input.startsAt) });
}

/** Rides a member hosts or has RSVP'd to, newest first. Includes unlisted and cancelled ones. */
export async function listMyRides(userId: string) {
  const db = getDb();
  const r = schema.rides;
  return db
    .select({
      id: r.id,
      title: r.title,
      startsAt: r.startsAt,
      meetingPoint: r.meetingPoint,
      visibility: r.visibility,
      inviteToken: r.inviteToken,
      cancelledAt: r.cancelledAt,
      hostId: r.hostId,
      routeId: r.routeId,
      status: schema.rsvps.status,
    })
    .from(r)
    .leftJoin(schema.rsvps, and(eq(schema.rsvps.rideId, r.id), eq(schema.rsvps.userId, userId)))
    .where(or(eq(r.hostId, userId), eq(schema.rsvps.userId, userId)))
    .orderBy(sql`${r.startsAt} desc`)
    .limit(200);
}

/** A member's own routes with the import they came from. */
export async function listMyRoutes(userId: string) {
  const rows = await getDb()
    .select({
      id: schema.routes.id,
      name: schema.routes.name,
      distanceKm: schema.routes.distanceKm,
      geometry: schema.routes.geometry,
      importId: schema.routes.importId,
      isPublic: schema.routes.isPublic,
      createdAt: schema.routes.createdAt,
    })
    .from(schema.routes)
    .where(eq(schema.routes.ownerId, userId))
    .orderBy(sql`${schema.routes.createdAt} desc`);
  return rows as Array<Omit<(typeof rows)[number], "geometry"> & { geometry: { coordinates: [number, number][] } }>;
}
