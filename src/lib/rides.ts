import { and, asc, eq, gte, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "./db";
import { newId } from "./ids";

export const REGIONS = {
  berlin: "Berlin",
  brandenburg: "Brandenburg",
  mv: "Mecklenburg-Vorpommern",
} as const;
export type Region = keyof typeof REGIONS;

export const PACES = {
  relaxed: "Relaxed (under 18 km/h)",
  steady: "Steady (18–24 km/h)",
  brisk: "Brisk (over 24 km/h)",
} as const;

export const newRideSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(4000).default(""),
  region: z.enum(["berlin", "brandenburg", "mv"]).default("berlin"),
  startsAt: z.coerce.date().refine((d) => d.getTime() > Date.now() - 60 * 60 * 1000, {
    message: "start time must be in the future",
  }),
  meetingPoint: z.string().trim().min(3).max(200),
  distanceKm: z.coerce.number().positive().max(500).optional(),
  pace: z.enum(["relaxed", "steady", "brisk"]).default("relaxed"),
  beginnerFriendly: z.boolean().default(true),
  noDrop: z.boolean().default(true),
  maxRiders: z.coerce.number().int().positive().max(500).optional(),
  whatsappEventUrl: z
    .string()
    .url()
    .refine((u) => /^https:\/\/(chat\.whatsapp\.com|wa\.me|whatsapp\.com)\//.test(u), {
      message: "must be a WhatsApp link",
    })
    .optional(),
  routeId: z.string().optional(),
});
export type NewRide = z.infer<typeof newRideSchema>;

export type RideSummary = {
  id: string;
  title: string;
  region: Region;
  startsAt: Date;
  meetingPoint: string;
  distanceKm: number | null;
  pace: keyof typeof PACES;
  beginnerFriendly: boolean;
  noDrop: boolean;
  host: string;
  going: number;
  maxRiders: number | null;
};

export async function listUpcomingRides(opts: { region?: Region; limit?: number } = {}) {
  const db = getDb();
  const r = schema.rides;
  const rows = await db
    .select({
      id: r.id,
      title: r.title,
      region: r.region,
      startsAt: r.startsAt,
      meetingPoint: r.meetingPoint,
      distanceKm: r.distanceKm,
      pace: r.pace,
      beginnerFriendly: r.beginnerFriendly,
      noDrop: r.noDrop,
      maxRiders: r.maxRiders,
      host: schema.user.name,
      going: sql<number>`(select count(*)::int from ${schema.rsvps} where ${schema.rsvps.rideId} = ${r.id} and ${schema.rsvps.status} = 'going')`,
    })
    .from(r)
    .innerJoin(schema.user, eq(schema.user.id, r.hostId))
    .where(
      and(
        gte(r.startsAt, new Date(Date.now() - 2 * 60 * 60 * 1000)),
        isNull(r.cancelledAt),
        opts.region ? eq(r.region, opts.region) : undefined,
      ),
    )
    .orderBy(asc(r.startsAt))
    .limit(opts.limit ?? 50);
  return rows as RideSummary[];
}

export async function getRide(id: string) {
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
  return { ...ride.ride, host: ride.host, riders, route: route ?? null };
}

export async function createRide(hostId: string, input: NewRide) {
  const db = getDb();
  if (input.routeId) {
    const [own] = await db
      .select({ id: schema.routes.id })
      .from(schema.routes)
      .where(and(eq(schema.routes.id, input.routeId), eq(schema.routes.ownerId, hostId)))
      .limit(1);
    if (!own) throw new Error("route not found among your routes");
  }
  const id = newId("ride");
  await db.insert(schema.rides).values({ id, hostId, ...input });
  await db.insert(schema.rsvps).values({ rideId: id, userId: hostId, status: "going" });
  return id;
}

export async function setRsvp(rideId: string, userId: string, status: "going" | "maybe" | "none") {
  const db = getDb();
  const ride = await getRide(rideId);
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
export const agentRideSchema = newRideSchema.omit({ startsAt: true }).extend({
  startsAt: z.iso.datetime({ offset: true }).describe("ISO 8601 with offset, e.g. 2026-12-06T10:00:00+01:00"),
  distanceKm: z.number().positive().max(500).optional(),
  maxRiders: z.number().int().positive().max(500).optional(),
});

export function agentRideToNewRide(input: z.infer<typeof agentRideSchema>): NewRide {
  return newRideSchema.parse({ ...input, startsAt: new Date(input.startsAt) });
}
