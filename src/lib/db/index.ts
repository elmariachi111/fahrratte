import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzleNode } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * Neon's HTTP driver on Vercel; plain node-postgres everywhere else
 * (local development, Docker, self-hosting).
 */
function createDb(url: string) {
  const isNeon = /\.neon\.tech\b/.test(url) || process.env.DB_DRIVER === "neon";
  if (isNeon) return drizzleNeon(neon(url), { schema });
  return drizzleNode(new Pool({ connectionString: url, max: 5 }), { schema }) as unknown as ReturnType<
    typeof drizzleNeon<typeof schema>
  >;
}

export type Db = ReturnType<typeof createDb>;

let cached: Db | undefined;

/** Lazily connects so builds and tests work without DATABASE_URL. */
export function getDb(): Db {
  if (cached) return cached;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  cached = createDb(url);
  return cached;
}

export { schema };
