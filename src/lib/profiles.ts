import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "./db";
import {
  BIKE_TYPE_KEYS,
  HOME_AREAS,
  LANGUAGE_KEYS,
  LOOKING_FOR_KEYS,
  PACE_KEYS,
  REGION_KEYS,
} from "./vocab";

/** Riding profile (UC3). Everything is optional; home area is a district, never an address. */
export const profileSchema = z
  .object({
    homeRegion: z.enum(REGION_KEYS).nullable().default(null),
    homeArea: z.string().nullable().default(null).describe("a district from the list for homeRegion"),
    pace: z.enum(PACE_KEYS).nullable().default(null),
    bikeTypes: z.array(z.enum(BIKE_TYPE_KEYS)).max(BIKE_TYPE_KEYS.length).default([]),
    languages: z.array(z.enum(LANGUAGE_KEYS)).max(LANGUAGE_KEYS.length).default([]),
    lookingFor: z.array(z.enum(LOOKING_FOR_KEYS)).max(LOOKING_FOR_KEYS.length).default([]),
    visibleToMembers: z.boolean().default(false).describe("show this profile to signed-in members"),
  })
  .refine((p) => p.homeArea === null || (p.homeRegion !== null && HOME_AREAS[p.homeRegion].includes(p.homeArea)), {
    message: "home area must be one of the districts of the home region",
    path: ["homeArea"],
  });
export type Profile = z.infer<typeof profileSchema>;

export const EMPTY_PROFILE: Profile = profileSchema.parse({});

export async function getProfile(userId: string): Promise<Profile> {
  const [row] = await getDb().select().from(schema.profiles).where(eq(schema.profiles.userId, userId));
  if (!row) return EMPTY_PROFILE;
  const { userId: _u, updatedAt: _t, ...rest } = row;
  return rest as Profile;
}

export async function saveProfile(userId: string, input: unknown): Promise<Profile> {
  const profile = profileSchema.parse(input);
  await getDb()
    .insert(schema.profiles)
    .values({ userId, ...profile })
    .onConflictDoUpdate({ target: schema.profiles.userId, set: { ...profile, updatedAt: new Date() } });
  return profile;
}

/** Applies a partial update on top of the stored profile (used by agents). */
export async function updateProfile(userId: string, patch: Partial<Profile>) {
  return saveProfile(userId, { ...(await getProfile(userId)), ...patch });
}

/** A member's profile as other signed-in members see it, or null if hidden. */
export async function getMemberProfile(handle: string) {
  const [row] = await getDb()
    .select({ handle: schema.user.name, since: schema.user.createdAt, profile: schema.profiles })
    .from(schema.user)
    .innerJoin(schema.profiles, eq(schema.profiles.userId, schema.user.id))
    .where(sql`lower(${schema.user.name}) = lower(${handle})`)
    .limit(1);
  if (!row || !row.profile.visibleToMembers) return null;
  const { userId: _u, updatedAt: _t, visibleToMembers: _v, ...profile } = row.profile;
  return { handle: row.handle, memberSince: row.since, ...profile };
}

/** Reads the profile form on /me and /welcome. */
export function profileFromForm(formData: FormData): unknown {
  const str = (k: string) => {
    const v = String(formData.get(k) ?? "").trim();
    return v === "" ? null : v;
  };
  // One select: "berlin" (just the region) or "berlin:Neukölln".
  const home = str("home");
  const [homeRegion, homeArea] = home ? [home.split(":")[0], home.split(":").slice(1).join(":") || null] : [null, null];
  return {
    homeRegion,
    homeArea,
    pace: str("pace"),
    bikeTypes: formData.getAll("bikeTypes").map(String),
    languages: formData.getAll("languages").map(String),
    lookingFor: formData.getAll("lookingFor").map(String),
    visibleToMembers: formData.get("visibleToMembers") === "on",
  };
}
