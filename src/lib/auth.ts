import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { passkey } from "@better-auth/passkey";
import { telegramLogin } from "./telegram-login";
import { getDb, schema } from "./db";

async function sendMagicLinkEmail(email: string, url: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    // Development fallback: no email provider configured.
    console.info(`[fahrratte] magic link for ${email}: ${url}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM ?? "Fahrratte <hallo@fahrratte.de>",
      to: email,
      subject: "Dein Fahrratte-Link / Your Fahrratte link",
      text: `Hallo! Hier ist dein Anmeldelink (15 Minuten gültig):\n${url}\n\nHi! Here is your sign-in link (valid for 15 minutes):\n${url}`,
    }),
  });
  if (!res.ok) throw new Error(`email provider answered ${res.status}`);
}

const ANIMALS = ["ratte", "igel", "fuchs", "dachs", "otter", "falke", "biber", "luchs"];

function randomHandle() {
  const animal = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
  return `${animal}-${Math.random().toString(36).slice(2, 6)}`;
}

function createAuth() {
  return betterAuth({
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
        passkey: schema.passkey,
      },
    }),
    emailAndPassword: { enabled: false },
    databaseHooks: {
      user: {
        create: {
          // Never derive a public name from the email: start with a random handle.
          before: async (u) => ({ data: { ...u, name: randomHandle() } }),
        },
      },
    },
    plugins: [
      magicLink({
        expiresIn: 15 * 60,
        sendMagicLink: async ({ email, url }) => sendMagicLinkEmail(email, url),
      }),
      passkey({
        rpName: "Fahrratte",
        // Defaults to the host of BETTER_AUTH_URL; set PASSKEY_RP_ID only to share passkeys across subdomains.
        rpID: process.env.PASSKEY_RP_ID || undefined,
      }),
      telegramLogin({ botToken: () => process.env.TELEGRAM_BOT_TOKEN }),
      nextCookies(),
    ],
  });
}

let cached: ReturnType<typeof createAuth> | undefined;

/** Lazily created so `next build` works without a database. */
export function getAuth() {
  cached ??= createAuth();
  return cached;
}
