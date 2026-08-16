import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

type D1Binding = Parameters<typeof drizzle>[0];

export function getDb() {
  const runtime = globalThis as unknown as { DB?: D1Binding };

  if (!runtime.DB) {
    throw new Error(
      "D1 binding `DB` is unavailable in this runtime. The Vercel deployment uses AI generation without D1 cache until a Vercel-compatible database is connected.",
    );
  }

  return drizzle(runtime.DB, { schema });
}
