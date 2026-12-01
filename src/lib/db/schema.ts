/**
 * Database schema.
 *
 * Every table that holds personal data has an owner column and is listed in
 * `src/lib/retention.ts`, which decides what happens to its rows when a member
 * removes an import or leaves. A test fails if a table is missing there.
 */
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Better Auth core tables. `user.name` holds the member's public handle, never
// a real name.
// ---------------------------------------------------------------------------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** WebAuthn passkeys (Better Auth passkey plugin). Field names follow the plugin. */
export const passkey = pgTable(
  "passkey",
  {
  id: text("id").primaryKey(),
  name: text("name"),
  publicKey: text("public_key").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  credentialID: text("credential_id").notNull(),
  counter: integer("counter").notNull(),
  deviceType: text("device_type").notNull(),
  backedUp: boolean("backed_up").notNull(),
  transports: text("transports"),
  createdAt: timestamp("created_at"),
  aaguid: text("aaguid"),
  },
  (t) => [index("passkey_user_id_idx").on(t.userId), index("passkey_credential_id_idx").on(t.credentialID)],
);

// ---------------------------------------------------------------------------
// Fahrratte tables
// ---------------------------------------------------------------------------

export const regionEnum = pgEnum("region", ["berlin", "brandenburg", "mv"]);
export const paceEnum = pgEnum("pace", ["relaxed", "steady", "brisk"]);
export const rsvpStatusEnum = pgEnum("rsvp_status", ["going", "maybe"]);
export const surfaceEnum = pgEnum("surface", ["paved", "mixed", "gravel", "trail"]);
/** "unlisted" rides are reachable only through their invite link. "group" arrives with groups (UC14). */
export const visibilityEnum = pgEnum("ride_visibility", ["public", "unlisted"]);

/**
 * Riding profile (UC3). Home area is a district from a fixed list, never an
 * address or a coordinate. Hidden from others unless the member opts in.
 */
export const profiles = pgTable("profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  homeRegion: regionEnum("home_region"),
  homeArea: text("home_area"),
  pace: paceEnum("pace"),
  bikeTypes: text("bike_types").array().notNull().default([]),
  languages: text("languages").array().notNull().default([]),
  lookingFor: text("looking_for").array().notNull().default([]),
  visibleToMembers: boolean("visible_to_members").notNull().default(false),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Consent ledger: one row per purpose granted, revocation is a timestamp. */
export const consents = pgTable("consents", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  purpose: text("purpose").notNull(),
  textVersion: text("text_version").notNull(),
  grantedAt: timestamp("granted_at").notNull().defaultNow(),
  revokedAt: timestamp("revoked_at"),
});

/** One row per clean-import package a member uploaded. */
export const imports = pgTable("imports", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  source: text("source").notNull(),
  cleanerName: text("cleaner_name").notNull(),
  cleanerVersion: text("cleaner_version").notNull(),
  itemCount: integer("item_count").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Routes come only from clean-import packages (already privacy-trimmed). */
export const routes = pgTable("routes", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  importId: text("import_id").references(() => imports.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  distanceKm: real("distance_km").notNull(),
  /** GeoJSON LineString, [lon, lat, ele?] */
  geometry: jsonb("geometry").notNull(),
  /** Shown to everyone on the routes page, the map and to agents. Off until the owner turns it on. */
  isPublic: boolean("is_public").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const rides = pgTable("rides", {
  id: text("id").primaryKey(),
  hostId: text("host_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  region: regionEnum("region").notNull().default("berlin"),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  meetingPoint: text("meeting_point").notNull(),
  /** Optional pin for the map. A public meeting spot, picked by the host. */
  meetingLat: real("meeting_lat"),
  meetingLng: real("meeting_lng"),
  distanceKm: real("distance_km"),
  surface: surfaceEnum("surface").notNull().default("paved"),
  /** Bikes that suit this ride; empty means any bike. */
  bikeTypes: text("bike_types").array().notNull().default([]),
  visibility: visibilityEnum("visibility").notNull().default("public"),
  /** Secret part of the invite link for unlisted rides. */
  inviteToken: text("invite_token"),
  pace: paceEnum("pace").notNull().default("relaxed"),
  beginnerFriendly: boolean("beginner_friendly").notNull().default(true),
  noDrop: boolean("no_drop").notNull().default(true),
  maxRiders: integer("max_riders"),
  whatsappEventUrl: text("whatsapp_event_url"),
  /** Link to the route on another platform (Komoot, Strava, …). Used instead of, or next to, an imported route. */
  routeUrl: text("route_url"),
  routeId: text("route_id").references(() => routes.id, { onDelete: "set null" }),
  cancelledAt: timestamp("cancelled_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const rsvps = pgTable(
  "rsvps",
  {
    rideId: text("ride_id")
      .notNull()
      .references(() => rides.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: rsvpStatusEnum("status").notNull().default("going"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.rideId, t.userId] })],
);

/**
 * Personal agent tokens for the MCP server. Only a SHA-256 hash is stored;
 * the member sees the token once. Revocable at any time.
 */
export const agentTokens = pgTable("agent_tokens", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  scopes: text("scopes").array().notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  lastUsedAt: timestamp("last_used_at"),
  revokedAt: timestamp("revoked_at"),
});

/** Proof that a deletion happened, without any link to who was deleted. */
export const deletionReceipts = pgTable("deletion_receipts", {
  receiptHash: text("receipt_hash").primaryKey(),
  deletedAt: timestamp("deleted_at").notNull().defaultNow(),
});
