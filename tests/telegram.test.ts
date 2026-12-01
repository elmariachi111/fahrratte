import { describe, expect, it } from "vitest";
import { normalizeBotUsername, verifyTelegramLogin } from "@/lib/telegram-login";

const BOT_TOKEN = "123456:TEST-token";

async function sign(fields: Record<string, string>) {
  const check = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join("\n");
  const secret = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(BOT_TOKEN));
  const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(check));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

describe("Telegram login verification", () => {
  const now = 1_800_000_000;
  const fields = { id: "4242", first_name: "Ada", username: "ada_rides", auth_date: String(now - 30) };

  it("accepts a correctly signed, fresh answer and keeps only the id", async () => {
    const hash = await sign(fields);
    expect(await verifyTelegramLogin({ ...fields, hash }, BOT_TOKEN, now)).toEqual({ ok: true, telegramId: "4242" });
  });

  it("rejects a tampered field", async () => {
    const hash = await sign(fields);
    const r = await verifyTelegramLogin({ ...fields, id: "4243", hash }, BOT_TOKEN, now);
    expect(r).toEqual({ ok: false, error: "bad_signature" });
  });

  it("rejects a signature made with another bot token", async () => {
    const hash = await sign(fields);
    const r = await verifyTelegramLogin({ ...fields, hash }, "999:other", now);
    expect(r.ok).toBe(false);
  });

  it("rejects old answers", async () => {
    const old = { ...fields, auth_date: String(now - 3600) };
    const r = await verifyTelegramLogin({ ...old, hash: await sign(old) }, BOT_TOKEN, now);
    expect(r).toEqual({ ok: false, error: "expired" });
  });

  it("rejects answers without a signature", async () => {
    expect((await verifyTelegramLogin(fields, BOT_TOKEN, now)).ok).toBe(false);
  });
});

describe("normalizeBotUsername", () => {
  it("accepts and cleans up the forms people paste", () => {
    expect(normalizeBotUsername("fahrratte_bot")).toBe("fahrratte_bot");
    expect(normalizeBotUsername("@FahrratteBot")).toBe("FahrratteBot");
    expect(normalizeBotUsername(" https://t.me/fahrratte_bot ")).toBe("fahrratte_bot");
    expect(normalizeBotUsername("telegram.me/fahrratte_bot?start=1")).toBe("fahrratte_bot");
  });
  it("rejects what can't be a bot username", () => {
    expect(normalizeBotUsername("")).toBeNull();
    expect(normalizeBotUsername(undefined)).toBeNull();
    expect(normalizeBotUsername("Fahrratte Bot")).toBeNull();
    expect(normalizeBotUsername("fahrratte")).toBeNull();
    expect(normalizeBotUsername("123456:ABC-token")).toBeNull();
  });
});
