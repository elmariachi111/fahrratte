/**
 * Fahrratte MCP server: agents are first-class members.
 * Public tools work without a token; acting as a member needs a personal
 * agent token (created and revoked at /me), sent as `Authorization: Bearer`.
 */
import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { z } from "zod";
import { memberFrom, verifyAgentToken } from "@/lib/agent-auth";
import { storeCleanPackage } from "@/lib/imports";
import { exportMemberData } from "@/lib/my-data";
import { getProfile, profileSchema, updateProfile } from "@/lib/profiles";
import {
  agentRideSchema,
  agentRideToNewRide,
  createRide,
  getRide,
  listPublicRoutes,
  listUpcomingRides,
  setRoutePublic,
  updateRouteDetails,
  setRsvp,
} from "@/lib/rides";
import { agentFilterSchema, agentProfilePatch } from "@/lib/agent-schemas";
import { HOME_AREAS, REGION_KEYS } from "@/lib/vocab";

const origin = () => process.env.BETTER_AUTH_URL ?? "https://fahrratte.de";

const text = (value: unknown) => ({
  content: [{ type: "text" as const, text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }],
});

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "list_rides",
      {
        title: "List upcoming rides",
        description:
          "Upcoming public rides in Berlin, Brandenburg or Mecklenburg-Vorpommern, filtered by place, date, distance, pace, surface and bike type. Public, no token needed.",
        inputSchema: agentFilterSchema,
      },
      async (input) => {
        const { from, to, ...rest } = input;
        const rides = await listUpcomingRides({
          ...rest,
          from: from ? new Date(from) : undefined,
          to: to ? new Date(to) : undefined,
        });
        return text(rides.map((r) => ({ ...r, url: `${origin()}/rides/${r.id}` })));
      },
    );

    server.registerTool(
      "list_routes",
      {
        title: "List public routes",
        description: "Routes members marked public, with their line geometry (GeoJSON LineString). Public, no token needed.",
        inputSchema: z.object({ limit: z.number().int().positive().max(100).optional() }),
      },
      async ({ limit }) => text(await listPublicRoutes({ limit })),
    );

    server.registerTool(
      "set_route_public",
      {
        title: "Share or unshare one of my routes",
        description:
          "Make one of the token's member's routes public (shown on the website and to agents) or private again. Ask the member first.",
        inputSchema: z.object({ routeId: z.string(), isPublic: z.boolean() }),
      },
      async ({ routeId, isPublic }, ctx) => {
        const userId = memberFrom(ctx.http?.authInfo, "rides:write");
        await setRoutePublic(userId, routeId, isPublic);
        return text({ routeId, isPublic, url: isPublic ? `${origin()}/routes/${routeId}` : undefined });
      },
    );

    server.registerTool(
      "update_route_details",
      {
        title: "Rename or describe one of my routes",
        description: "Set the name and description of one of the token's member's routes.",
        inputSchema: z.object({
          routeId: z.string(),
          name: z.string().min(2).max(120),
          description: z.string().max(4000).optional(),
        }),
      },
      async ({ routeId, name, description }, ctx) => {
        const userId = memberFrom(ctx.http?.authInfo, "rides:write");
        return text(await updateRouteDetails(userId, routeId, { name, description: description ?? "" }));
      },
    );

    server.registerTool(
      "get_ride",
      {
        title: "Get a ride",
        description:
          "Details of one ride, including who is going (handles only). Invite-only rides need the invite code from their link.",
        inputSchema: z.object({ rideId: z.string(), invite: z.string().optional() }),
      },
      async ({ rideId, invite }, ctx) => {
        const userId = typeof ctx.http?.authInfo?.extra?.userId === "string" ? ctx.http.authInfo.extra.userId : null;
        const ride = await getRide(rideId, { userId, invite });
        if (!ride) return text("Ride not found.");
        const { hostId, riders, inviteToken, ...rest } = ride;
        return text({
          ...rest,
          inviteToken: userId === hostId ? inviteToken : undefined,
          riders: riders.map((r) => ({ handle: r.handle, status: r.status })),
        });
      },
    );

    server.registerTool(
      "create_ride",
      {
        title: "Announce a ride",
        description:
          "Announce a social ride as the token's member. Ask the people involved before announcing on their behalf. To share the route, prefer routeUrl (a Komoot/Strava/… link) over importing it.",
        inputSchema: agentRideSchema,
      },
      async (input, ctx) => {
        const userId = memberFrom(ctx.http?.authInfo, "rides:write");
        const { id, inviteToken } = await createRide(userId, agentRideToNewRide(input));
        const url = `${origin()}/rides/${id}${inviteToken ? `?invite=${inviteToken}` : ""}`;
        return text({ rideId: id, url, inviteOnly: !!inviteToken });
      },
    );

    server.registerTool(
      "rsvp",
      {
        title: "RSVP to a ride",
        description: "Join (going/maybe) or leave (none) a ride as the token's member.",
        inputSchema: z.object({
          rideId: z.string(),
          status: z.enum(["going", "maybe", "none"]),
          invite: z.string().optional().describe("invite code, for invite-only rides"),
        }),
      },
      async ({ rideId, status, invite }, ctx) => {
        const userId = memberFrom(ctx.http?.authInfo, "rides:write");
        await setRsvp(rideId, userId, status, invite);
        return text(`RSVP set to ${status}.`);
      },
    );

    server.registerTool(
      "import_clean_package",
      {
        title: "Import a clean package",
        description:
          "Upload a clean-import package produced locally by fahrratte-clean. Raw exports are rejected.",
        inputSchema: z.object({ package: z.unknown() }),
      },
      async ({ package: pkg }, ctx) => {
        const userId = memberFrom(ctx.http?.authInfo, "rides:write");
        return text(await storeCleanPackage(userId, pkg));
      },
    );

    server.registerTool(
      "list_home_areas",
      {
        title: "List home areas",
        description: "The districts a member can give as home area, per region. Public.",
        inputSchema: z.object({}),
      },
      async () => text(HOME_AREAS),
    );

    server.registerTool(
      "get_my_profile",
      {
        title: "Get my riding profile",
        description: "The token's member's riding profile: home area, pace, bikes, languages, what they look for.",
        inputSchema: z.object({}),
      },
      async (_args, ctx) => {
        const userId = memberFrom(ctx.http?.authInfo, "me:read");
        return text(await getProfile(userId));
      },
    );

    server.registerTool(
      "update_my_profile",
      {
        title: "Update my riding profile",
        description:
          "Change parts of the token's member's riding profile; fields left out stay as they are. Home area is a district, never an address. Ask the member before making the profile visible.",
        inputSchema: agentProfilePatch,
      },
      async (patch, ctx) => {
        const userId = memberFrom(ctx.http?.authInfo, "me:write");
        const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
        const result = profileSchema.safeParse({ ...(await getProfile(userId)), ...clean });
        if (!result.success) return text(`Not saved: ${result.error.issues.map((i) => i.message).join("; ")}`);
        return text(await updateProfile(userId, clean));
      },
    );

    server.registerTool(
      "export_my_data",
      {
        title: "Export my data",
        description: "Everything Fahrratte holds about the token's member, as JSON.",
        inputSchema: z.object({}),
      },
      async (_args, ctx) => {
        const userId = memberFrom(ctx.http?.authInfo, "me:read");
        return text(await exportMemberData(userId));
      },
    );
  },
  { serverInfo: { name: "fahrratte", version: "0.2.0" } },
);

const authed = withMcpAuth(handler, verifyAgentToken, { required: false });

export { authed as GET, authed as POST };
