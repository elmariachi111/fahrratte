import { describe, expect, it } from "vitest";
import { parseRouteUrl, routePlatformName } from "@/lib/route-links";
import { newRideSchema } from "@/lib/rides";

const ride = { title: "Easy loop", startsAt: new Date(Date.now() + 86_400_000), meetingPoint: "Alex" };

describe("route links", () => {
  it("names well-known platforms", () => {
    expect(routePlatformName("https://www.komoot.com/tour/123456")).toBe("Komoot");
    expect(routePlatformName("https://www.komoot.de/smarttour/987")).toBe("Komoot");
    expect(routePlatformName("https://www.strava.com/routes/42")).toBe("Strava");
    expect(routePlatformName("https://ridewithgps.com/routes/1")).toBe("Ride with GPS");
    expect(routePlatformName("https://www.example.org/my-tour")).toBe("example.org");
  });

  it("accepts https links only", () => {
    expect(parseRouteUrl("http://komoot.com/tour/1")).toBeNull();
    expect(parseRouteUrl("javascript:alert(1)")).toBeNull();
    expect(parseRouteUrl("not a url")).toBeNull();
    expect(newRideSchema.safeParse({ ...ride, routeUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(newRideSchema.parse({ ...ride, routeUrl: "https://www.komoot.com/tour/1" }).routeUrl).toBe("https://www.komoot.com/tour/1");
  });

  it("is optional, like the GPX route", () => {
    const r = newRideSchema.parse(ride);
    expect(r.routeUrl).toBeUndefined();
    expect(r.routeId).toBeUndefined();
  });
});
