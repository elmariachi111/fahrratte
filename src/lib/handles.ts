import { and, ne, sql } from "drizzle-orm";
import { getDb, schema } from "./db";

export const HANDLE_RULE = "2–30 letters, digits, _ . -";
export const HANDLE_PATTERN = /^[\p{L}\p{N}_.-]{2,30}$/u;

/** Sets a member's public handle. Handles are unique, ignoring case. */
export async function setHandle(userId: string, raw: string) {
  const handle = raw.trim();
  if (!HANDLE_PATTERN.test(handle)) return { ok: false as const, error: HANDLE_RULE };
  const db = getDb();
  const [taken] = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(and(sql`lower(${schema.user.name}) = lower(${handle})`, ne(schema.user.id, userId)))
    .limit(1);
  if (taken) return { ok: false as const, error: "That handle is taken." };
  await db.update(schema.user).set({ name: handle, updatedAt: new Date() }).where(sql`${schema.user.id} = ${userId}`);
  return { ok: true as const, handle };
}
