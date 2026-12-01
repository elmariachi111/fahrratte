/** Input schemas for MCP tools. They must convert to JSON Schema, so no coerced dates here. */
import { z } from "zod";
import { rideFilterSchema } from "./rides";
import { BIKE_TYPE_KEYS, LANGUAGE_KEYS, LOOKING_FOR_KEYS, PACE_KEYS, REGION_KEYS } from "./vocab";

/** Filters for agents: dates as ISO strings so the schema converts to JSON Schema. */
export const agentFilterSchema = rideFilterSchema.extend({
  from: z.iso.datetime({ offset: true }).optional().describe("earliest start, ISO 8601 with offset"),
  to: z.iso.datetime({ offset: true }).optional().describe("latest start, ISO 8601 with offset"),
  minKm: z.number().nonnegative().max(500).optional(),
  maxKm: z.number().positive().max(500).optional(),
  limit: z.number().int().positive().max(200).optional(),
});

/** Partial profile update for agents (every field optional, nothing defaulted). */
export const agentProfilePatch = z.object({
  homeRegion: z.enum(REGION_KEYS).nullable().optional(),
  homeArea: z.string().nullable().optional().describe("a district of homeRegion; see list_home_areas"),
  pace: z.enum(PACE_KEYS).nullable().optional(),
  bikeTypes: z.array(z.enum(BIKE_TYPE_KEYS)).optional(),
  languages: z.array(z.enum(LANGUAGE_KEYS)).optional(),
  lookingFor: z.array(z.enum(LOOKING_FOR_KEYS)).optional(),
  visibleToMembers: z.boolean().optional(),
});
