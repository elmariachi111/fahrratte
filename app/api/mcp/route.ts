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
import { agentRideSchema, agentRideToNewRide, createRide, getRide, listUpcomingRides, setRsvp } from "@/lib/rides";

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
          "Upcoming social rides in Berlin, Brandenburg or Mecklenburg-Vorpommern. Public, no token needed.",
        inputSchema: z.object({
          region: z.enum(["berlin", "brandenburg", "mv"]).optional(),
          beginnerFriendlyOnly: z.boolean().optional(),
        }),
      },
      async ({ region, beginnerFriendlyOnly }) => {
        const rides = await listUpcomingRides({ region });
        return text(beginnerFriendlyOnly ? rides.filter((r) => r.beginnerFriendly) : rides);
      },
    );

    server.registerTool(
      "get_ride",
      {
        title: "Get a ride",
        description: "Details of one ride, including who is going (handles only).",
        inputSchema: z.object({ rideId: z.string() }),
      },
      async ({ rideId }) => {
        const ride = await getRide(rideId);
        if (!ride) return text("Ride not found.");
        const { hostId: _h, riders, ...rest } = ride;
        return text({ ...rest, riders: riders.map((r) => ({ handle: r.handle, status: r.status })) });
      },
    );

    server.registerTool(
      "create_ride",
      {
        title: "Announce a ride",
        description:
          "Announce a social ride as the token's member. Ask the people involved before announcing on their behalf.",
        inputSchema: agentRideSchema,
      },
      async (input, ctx) => {
        const userId = memberFrom(ctx.http?.authInfo, "rides:write");
        const id = await createRide(userId, agentRideToNewRide(input));
        return text({ rideId: id, url: `/rides/${id}` });
      },
    );

    server.registerTool(
      "rsvp",
      {
        title: "RSVP to a ride",
        description: "Join (going/maybe) or leave (none) a ride as the token's member.",
        inputSchema: z.object({ rideId: z.string(), status: z.enum(["going", "maybe", "none"]) }),
      },
      async ({ rideId, status }, ctx) => {
        const userId = memberFrom(ctx.http?.authInfo, "rides:write");
        await setRsvp(rideId, userId, status);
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
  { serverInfo: { name: "fahrratte", version: "0.1.0" } },
);

const authed = withMcpAuth(handler, verifyAgentToken, { required: false });

export { authed as GET, authed as POST };
