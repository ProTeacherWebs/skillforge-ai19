import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { getDatabaseUrl } from "@/lib/env";
import * as schema from "./schema";

let cachedDb: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function getDb() {
  if (!cachedDb) {
    const sql = neon(getDatabaseUrl());
    cachedDb = drizzle(sql, { schema });
  }
  return cachedDb;
}

export * from "./schema";
