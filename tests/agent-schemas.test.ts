import { describe, expect, it } from "vitest";
import { z } from "zod";
import { agentRideSchema, agentRideToNewRide } from "@/lib/rides";

describe("agent-facing schemas", () => {
  it("convert to JSON Schema (MCP tools/list needs this)", () => {
    expect(() => z.toJSONSchema(agentRideSchema)).not.toThrow();
  });

  it("turn an agent ride into a stored ride", () => {
    const ride = agentRideToNewRide({
      title: "Easy Tiergarten loop",
      startsAt: "2030-12-06T10:00:00+01:00",
      meetingPoint: "Brandenburger Tor",
    } as z.infer<typeof agentRideSchema>);
    expect(ride.startsAt.toISOString()).toBe("2030-12-06T09:00:00.000Z");
    expect(ride.beginnerFriendly).toBe(true);
  });
});
