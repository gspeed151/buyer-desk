import { integer, text } from "drizzle-orm/sqlite-core";

/** Columns every business table carries (BUILD_SHEET Section 7). Timestamps are ISO 8601 UTC text. */
export const base = () => ({
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  tenantId: text("tenant_id").notNull().default("brian"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()).$onUpdateFn(() => new Date().toISOString()),
});

/** Provenance for any fact row: no invented facts (AGENTS.md). */
export const provenance = () => ({
  sourceUrl: text("source_url"),
  retrievedAt: text("retrieved_at"),
  verified: integer("verified", { mode: "boolean" }).notNull().default(false),
});

/** Marks rows produced by the fake-data generator so practice data never mixes with real data. */
export const practice = () => ({
  isPractice: integer("is_practice", { mode: "boolean" }).notNull().default(false),
});

export const bool = (name: string) => integer(name, { mode: "boolean" });
export const cents = (name: string) => integer(name); // money in integer cents
export const json = <T>(name: string) => text(name, { mode: "json" }).$type<T>();
