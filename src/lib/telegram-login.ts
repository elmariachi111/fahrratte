/**
 * "Log in with Telegram" for Better Auth (UC2).
 *
 * Telegram's login widget redirects to /api/auth/telegram/callback with the
 * member's Telegram id and a signature made with our bot token
 * (https://core.telegram.org/widgets/login#checking-authorization). We verify
 * the signature, keep only the numeric Telegram id (no name, no photo, no
 * username), and sign the member in, creating an account with a random handle
 * if needed. When a member is already signed in, the Telegram id is linked to
 * their account instead.
 */
import type { BetterAuthPlugin } from "better-auth";
import { createAuthEndpoint, getSessionFromCtx } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";

export const TELEGRAM_PROVIDER_ID = "telegram";
/** How long a signed widget answer stays valid. */
export const TELEGRAM_MAX_AGE_SECONDS = 10 * 60;
/** Telegram members have no email. The user table needs one, so they get an undeliverable placeholder. */
export const PLACEHOLDER_EMAIL_DOMAIN = "telegram.fahrratte.invalid";

export const isPlaceholderEmail = (email: string) => email.endsWith(`@${PLACEHOLDER_EMAIL_DOMAIN}`);

async function hmacSha256Hex(key: ArrayBuffer, data: string) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(data));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualHex(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Checks a Telegram login widget answer. Returns the Telegram user id, or an
 * error code. `params` are all query parameters Telegram sent.
 */
export async function verifyTelegramLogin(
  params: Record<string, string>,
  botToken: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<{ ok: true; telegramId: string } | { ok: false; error: string }> {
  const { hash, ...fields } = params;
  if (!hash || !/^[0-9a-f]{64}$/.test(hash)) return { ok: false, error: "missing_signature" };
  if (!fields.id || !/^\d{1,20}$/.test(fields.id)) return { ok: false, error: "missing_id" };
  const authDate = Number(fields.auth_date);
  if (!Number.isFinite(authDate)) return { ok: false, error: "missing_date" };
  if (nowSeconds - authDate > TELEGRAM_MAX_AGE_SECONDS || authDate - nowSeconds > 60) {
    return { ok: false, error: "expired" };
  }
  const checkString = Object.keys(fields)
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join("\n");
  const secret = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(botToken));
  const expected = await hmacSha256Hex(secret, checkString);
  if (!timingSafeEqualHex(expected, hash)) return { ok: false, error: "bad_signature" };
  return { ok: true, telegramId: fields.id };
}

const LINK_ERRORS: Record<string, string> = {
  linked_elsewhere: "That Telegram account already belongs to another Fahrratte member.",
  expired: "That Telegram login was too old. Please try again.",
  default: "We couldn't link Telegram. Please try again.",
};

/** Only the widget's own fields take part in the signature; anything else is dropped. */
const WIDGET_FIELDS = ["id", "first_name", "last_name", "username", "photo_url", "auth_date", "hash"] as const;

export function telegramLogin(opts: { botToken: () => string | undefined; newUserPath?: string; homePath?: string }) {
  const newUserPath = opts.newUserPath ?? "/welcome";
  const homePath = opts.homePath ?? "/me";
  return {
    id: "telegram-login",
    endpoints: {
      telegramCallback: createAuthEndpoint("/telegram/callback", { method: "GET" }, async (ctx) => {
        const current = await getSessionFromCtx(ctx).catch(() => null);
        const fail = (code: string) =>
          ctx.redirect(current ? `${homePath}?error=${encodeURIComponent(LINK_ERRORS[code] ?? LINK_ERRORS.default)}` : `/signin?error=telegram_${code}`);
        const botToken = opts.botToken();
        if (!botToken) throw fail("not_configured");
        const query = (ctx.query ?? {}) as Record<string, unknown>;
        const params: Record<string, string> = {};
        for (const k of WIDGET_FIELDS) {
          const v = query[k];
          if (typeof v === "string" || typeof v === "number") params[k] = String(v);
        }
        const result = await verifyTelegramLogin(params, botToken);
        if (!result.ok) throw fail(result.error);
        const accountKey = { providerId: TELEGRAM_PROVIDER_ID, accountId: result.telegramId };
        const adapter = ctx.context.internalAdapter;
        const existing = await adapter.findAccountByKey(accountKey);

        if (current) {
          // Linking Telegram to the signed-in account.
          if (existing && existing.userId !== current.user.id) throw fail("linked_elsewhere");
          if (!existing) await adapter.linkAccount({ ...accountKey, userId: current.user.id });
          throw ctx.redirect(`${homePath}?linked=telegram`);
        }

        let user = existing ? await adapter.findUserById(existing.userId) : null;
        let isNew = false;
        if (!user) {
          if (existing) await adapter.deleteAccount(existing.id); // orphaned row
          user = await adapter.createUser(
            {
              email: `tg-${result.telegramId}@${PLACEHOLDER_EMAIL_DOMAIN}`,
              emailVerified: false,
              name: "", // replaced by a random handle in the user.create hook
            },
            { method: "telegram" },
          );
          await adapter.linkAccount({ ...accountKey, userId: user.id });
          isNew = true;
        }
        const session = await adapter.createSession(user.id);
        await setSessionCookie(ctx, { session, user });
        throw ctx.redirect(isNew ? newUserPath : homePath);
      }),
    },
  } satisfies BetterAuthPlugin;
}

/**
 * Turns whatever someone pasted as the bot's username ("@fahrratte_bot",
 * "https://t.me/fahrratte_bot", " fahrratte_bot ") into the bare username the
 * login widget expects. Returns null when it can't be a bot username: Telegram
 * bot usernames are 5 to 32 letters, digits or underscores and end in "bot".
 */
export function normalizeBotUsername(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const name = raw
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?(t\.me|telegram\.me)\//i, "")
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "");
  return /^[A-Za-z0-9_]{5,32}$/.test(name) && /bot$/i.test(name) ? name : null;
}

let cachedBot: { token: string; username: string } | undefined;

/**
 * The bot's username, needed by the login widget. Asked from Telegram with
 * TELEGRAM_BOT_TOKEN (the token decides which bot checks the signatures, so
 * its own username is the only one that can work). TELEGRAM_BOT_USERNAME is
 * a fallback for when Telegram can't be reached, and is cleaned up first.
 */
export async function telegramBotUsername(): Promise<string | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const configured = normalizeBotUsername(process.env.TELEGRAM_BOT_USERNAME);
  if (process.env.TELEGRAM_BOT_USERNAME && !configured) {
    console.warn("TELEGRAM_BOT_USERNAME is not a bot username (5-32 letters, digits or _, ending in 'bot'); ignoring it.");
  }
  if (!token) return configured;
  if (cachedBot?.token === token) return cachedBot.username;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, { signal: AbortSignal.timeout(3000) });
    const body = (await res.json()) as { ok?: boolean; result?: { username?: string } };
    const username = body.ok ? normalizeBotUsername(body.result?.username) : null;
    if (!username) {
      console.warn("Telegram getMe failed for TELEGRAM_BOT_TOKEN; is the token right?");
      return configured;
    }
    if (configured && configured.toLowerCase() !== username.toLowerCase()) {
      console.warn(`TELEGRAM_BOT_USERNAME (${configured}) is not the bot of TELEGRAM_BOT_TOKEN (${username}); using ${username}.`);
    }
    cachedBot = { token, username };
    return username;
  } catch {
    return configured; // Telegram unreachable; try again on the next request
  }
}
