export const AGENT_SCOPES = ["rides:read", "rides:write", "me:read", "me:write"] as const;
export type AgentScope = (typeof AGENT_SCOPES)[number];

const TOKEN_PREFIX = "fr_";

function toBase64Url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function generateAgentToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return TOKEN_PREFIX + toBase64Url(bytes);
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function looksLikeAgentToken(token: string | undefined): token is string {
  return typeof token === "string" && token.startsWith(TOKEN_PREFIX) && token.length > 20;
}
