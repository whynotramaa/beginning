import pg from "pg";
import { migrate } from "../scripts/migrate";
import { testEnv } from "../vitest.config";

export default async function setup() {
  const env = testEnv();
  if (!new URL(env.DATABASE_URL).pathname.endsWith("_test"))
    throw new Error("Tests only run against a database whose name ends in _test");
  const db = new pg.Client({ connectionString: env.DATABASE_MIGRATION_URL });
  await db.connect();
  await db.query("drop schema public cascade; create schema public");
  await db.end();
  await migrate(env.DATABASE_MIGRATION_URL, env.DATABASE_URL);
}
