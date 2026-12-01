import { eq } from "drizzle-orm";
import { getDb, schema } from "./db";

/** Everything Fahrratte holds about one member, as a portable JSON document. */
export async function exportMemberData(userId: string) {
  const db = getDb();
  const [profile] = await db.select().from(schema.user).where(eq(schema.user.id, userId));
  if (!profile) throw new Error("member not found");
  const [riding, passkeys, linkedAccounts, consents, imports, routes, rides, rsvps, tokens] = await Promise.all([
    db.select().from(schema.profiles).where(eq(schema.profiles.userId, userId)),
    db
      .select({
        id: schema.passkey.id,
        name: schema.passkey.name,
        deviceType: schema.passkey.deviceType,
        backedUp: schema.passkey.backedUp,
        createdAt: schema.passkey.createdAt,
      })
      .from(schema.passkey)
      .where(eq(schema.passkey.userId, userId)),
    db
      .select({
        providerId: schema.account.providerId,
        accountId: schema.account.accountId,
        createdAt: schema.account.createdAt,
      })
      .from(schema.account)
      .where(eq(schema.account.userId, userId)),
    db.select().from(schema.consents).where(eq(schema.consents.userId, userId)),
    db.select().from(schema.imports).where(eq(schema.imports.ownerId, userId)),
    db.select().from(schema.routes).where(eq(schema.routes.ownerId, userId)),
    db.select().from(schema.rides).where(eq(schema.rides.hostId, userId)),
    db.select().from(schema.rsvps).where(eq(schema.rsvps.userId, userId)),
    db
      .select({
        id: schema.agentTokens.id,
        label: schema.agentTokens.label,
        scopes: schema.agentTokens.scopes,
        createdAt: schema.agentTokens.createdAt,
        lastUsedAt: schema.agentTokens.lastUsedAt,
        revokedAt: schema.agentTokens.revokedAt,
      })
      .from(schema.agentTokens)
      .where(eq(schema.agentTokens.userId, userId)),
  ]);
  return {
    format: "fahrratte.member-export",
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: {
      id: profile.id,
      handle: profile.name,
      email: profile.email,
      createdAt: profile.createdAt,
    },
    ridingProfile: riding[0] ?? null,
    passkeys,
    linkedAccounts,
    consents,
    imports,
    routes,
    rides,
    rsvps,
    agentTokens: tokens,
  };
}

async function sha256Hex(text: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Deletes the member. Every personal table cascades from `user`
 * (see src/lib/retention.ts). Returns a receipt the member keeps; we store
 * only its hash, unlinked from any person.
 */
export async function deleteMember(userId: string) {
  const db = getDb();
  const snapshot = await exportMemberData(userId);
  const receipt = {
    format: "fahrratte.deletion-receipt",
    version: 1,
    memberId: userId,
    deletedAt: new Date().toISOString(),
    counts: {
      routes: snapshot.routes.length,
      rides: snapshot.rides.length,
      rsvps: snapshot.rsvps.length,
      imports: snapshot.imports.length,
      consents: snapshot.consents.length,
      agentTokens: snapshot.agentTokens.length,
      passkeys: snapshot.passkeys.length,
      ridingProfile: snapshot.ridingProfile ? 1 : 0,
    },
    nonce: crypto.randomUUID(),
  };
  const receiptHash = await sha256Hex(JSON.stringify(receipt));
  await db.delete(schema.user).where(eq(schema.user.id, userId));
  await db.insert(schema.deletionReceipts).values({ receiptHash });
  return { receipt, receiptHash };
}

export async function removeImport(userId: string, importId: string) {
  const db = getDb();
  const [imp] = await db.select().from(schema.imports).where(eq(schema.imports.id, importId));
  if (!imp || imp.ownerId !== userId) throw new Error("import not found");
  // routes cascade from imports
  await db.delete(schema.imports).where(eq(schema.imports.id, importId));
}
