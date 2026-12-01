import { describe, expect, it } from "vitest";
import { generateAgentToken, hashToken, looksLikeAgentToken } from "@/lib/tokens";
import { berlinLocalToDate } from "@/lib/time";

describe("agent tokens", () => {
  it("are prefixed, unique and hash deterministically", async () => {
    const a = generateAgentToken();
    const b = generateAgentToken();
    expect(a).not.toBe(b);
    expect(looksLikeAgentToken(a)).toBe(true);
    expect(looksLikeAgentToken("Bearer nope")).toBe(false);
    expect(await hashToken(a)).toBe(await hashToken(a));
    expect(await hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("berlinLocalToDate", () => {
  it("handles winter time (UTC+1)", () => {
    expect(berlinLocalToDate("2026-12-06T10:00").toISOString()).toBe("2026-12-06T09:00:00.000Z");
  });
  it("handles summer time (UTC+2)", () => {
    expect(berlinLocalToDate("2027-06-06T10:00").toISOString()).toBe("2027-06-06T08:00:00.000Z");
  });
});
