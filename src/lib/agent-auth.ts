import type { AuthInfo } from "@modelcontextprotocol/server";
import { and, eq, isNull } from "drizzle-orm";
import { getDb, schema } from "./db";
import { hashToken, looksLikeAgentToken, type AgentScope } from "./tokens";

export async function verifyAgentToken(_req: Request, bearer?: string): Promise<AuthInfo | undefined> {
  if (!looksLikeAgentToken(bearer)) return undefined;
  const db = getDb();
  const tokenHash = await hashToken(bearer);
  const [row] = await db
    .select()
    .from(schema.agentTokens)
    .where(and(eq(schema.agentTokens.tokenHash, tokenHash), isNull(schema.agentTokens.revokedAt)))
    .limit(1);
  if (!row) return undefined;
  await db
    .update(schema.agentTokens)
    .set({ lastUsedAt: new Date() })
    .where(eq(schema.agentTokens.id, row.id));
  return { token: bearer, clientId: row.id, scopes: row.scopes, extra: { userId: row.userId } };
}

export function memberFrom(authInfo: AuthInfo | undefined, scope: AgentScope): string {
  const userId = authInfo?.extra?.userId;
  if (typeof userId !== "string") {
    throw new Error(
      "This tool needs a Fahrratte agent token. Create one at /me and send it as a Bearer token.",
    );
  }
  if (!authInfo?.scopes.includes(scope)) throw new Error(`This token lacks the ${scope} scope.`);
  return userId;
}
