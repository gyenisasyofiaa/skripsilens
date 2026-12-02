import { existsSync } from "node:fs";
import { defineConfig, env } from "prisma/config";

// Di server, variabel bisa juga diberikan langsung lewat environment tanpa file .env.local.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});