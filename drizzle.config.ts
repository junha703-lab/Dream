import { defineConfig } from "drizzle-kit";

export default defineConfig({
  out: "./drizzle",
  schema: "./lib/server/db/schema.ts",
  dialect: "postgresql",
  schemaFilter: ["odyssey"],
  migrations: { table: "odyssey_migrations" },
});
