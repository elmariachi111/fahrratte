import { describe, expect, it } from "vitest";
import { z } from "zod";
import { agentFilterSchema, agentProfilePatch } from "@/lib/agent-schemas";
import { canView, filtersFromSearchParams, newRideSchema } from "@/lib/rides";
import { EMPTY_PROFILE, profileFromForm, profileSchema } from "@/lib/profiles";
import { HOME_AREAS } from "@/lib/vocab";

const ride = {
  title: "Easy Tiergarten loop",
  startsAt: new Date(Date.now() + 86_400_000),
  meetingPoint: "Brandenburger Tor",
};

describe("riding profile", () => {
  it("is empty and hidden by default", () => {
    expect(EMPTY_PROFILE).toMatchObject({ homeRegion: null, homeArea: null, visibleToMembers: false, bikeTypes: [] });
  });

  it("accepts a district of the home region only", () => {
    expect(profileSchema.safeParse({ homeRegion: "berlin", homeArea: "Neukölln" }).success).toBe(true);
    expect(profileSchema.safeParse({ homeRegion: "mv", homeArea: "Neukölln" }).success).toBe(false);
    expect(profileSchema.safeParse({ homeArea: "Neukölln" }).success).toBe(false);
    expect(profileSchema.safeParse({ homeRegion: "berlin", homeArea: "Sonnenallee 12" }).success).toBe(false);
  });

  it("rejects unknown bikes, languages and wishes", () => {
    expect(profileSchema.safeParse({ bikeTypes: ["unicycle"] }).success).toBe(false);
    expect(profileSchema.safeParse({ languages: ["klingon"] }).success).toBe(false);
    expect(profileSchema.safeParse({ lookingFor: ["dates"] }).success).toBe(false);
  });

  it("reads the web form", () => {
    const fd = new FormData();
    fd.set("home", "brandenburg:Potsdam");
    fd.set("pace", "steady");
    fd.append("bikeTypes", "gravel");
    fd.append("bikeTypes", "ebike");
    fd.append("languages", "de");
    fd.append("lookingFor", "commute");
    const p = profileSchema.parse(profileFromForm(fd));
    expect(p).toMatchObject({ homeRegion: "brandenburg", homeArea: "Potsdam", pace: "steady", bikeTypes: ["gravel", "ebike"] });
    expect(p.visibleToMembers).toBe(false);
  });

  it("has districts for every region", () => {
    for (const areas of Object.values(HOME_AREAS)) expect(areas.length).toBeGreaterThan(5);
  });
});

describe("announcing a ride", () => {
  it("defaults to public, paved, any bike", () => {
    expect(newRideSchema.parse(ride)).toMatchObject({ visibility: "public", surface: "paved", bikeTypes: [] });
  });

  it("needs both pin coordinates, inside the service area", () => {
    expect(newRideSchema.safeParse({ ...ride, meetingLat: 52.5163, meetingLng: 13.3777 }).success).toBe(true);
    expect(newRideSchema.safeParse({ ...ride, meetingLat: 52.5163 }).success).toBe(false);
    expect(newRideSchema.safeParse({ ...ride, meetingLat: 48.137, meetingLng: 11.575 }).success).toBe(false); // Munich
  });

  it("lets only the right people see an unlisted ride", () => {
    const r = { visibility: "unlisted" as const, inviteToken: "secret", hostId: "host", riders: [{ userId: "rider" }] };
    expect(canView(r, {})).toBe(false);
    expect(canView(r, { invite: "wrong" })).toBe(false);
    expect(canView(r, { invite: "secret" })).toBe(true);
    expect(canView(r, { userId: "host" })).toBe(true);
    expect(canView(r, { userId: "rider" })).toBe(true);
    expect(canView(r, { userId: "stranger" })).toBe(false);
    expect(canView({ ...r, visibility: "public" }, {})).toBe(true);
  });
});

describe("browse filters", () => {
  it("read from the URL, ignoring junk", () => {
    const f = filtersFromSearchParams({ region: "mv", pace: ["relaxed", "steady"], surface: "gravel,mixed", maxKm: "40", bikeType: "cargo", beginner: "1" });
    expect(f).toMatchObject({ region: "mv", pace: ["relaxed", "steady"], surface: ["gravel", "mixed"], maxKm: 40, bikeType: "cargo", beginnerFriendlyOnly: true });
    expect(filtersFromSearchParams({ region: "bavaria" })).toEqual({});
  });

  it("treat a date as a whole day in Berlin", () => {
    const f = filtersFromSearchParams({ from: "2026-12-06", to: "2026-12-06" });
    expect(f.from?.toISOString()).toBe("2026-12-05T23:00:00.000Z");
    expect(f.to?.toISOString()).toBe("2026-12-06T22:59:00.000Z");
  });

  it("convert to JSON Schema for MCP", () => {
    expect(() => z.toJSONSchema(agentFilterSchema)).not.toThrow();
    expect(() => z.toJSONSchema(agentProfilePatch)).not.toThrow();
  });
});
