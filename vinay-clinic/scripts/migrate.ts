import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import pg from "pg";

const DIR = path.join(import.meta.dirname, "../migrations");

export async function migrate(ownerUrl: string, runtimeUrl: string) {
  const runtime = new URL(runtimeUrl);
  const role = decodeURIComponent(runtime.username);
  const password = decodeURIComponent(runtime.password);
  if (!role || !password) throw new Error("DATABASE_URL needs the runtime role name and password");
  if (role === decodeURIComponent(new URL(ownerUrl).username)) {
    throw new Error(
      "DATABASE_URL must use a different role from DATABASE_MIGRATION_URL, otherwise row-level security can be bypassed",
    );
  }
  const db = new pg.Client({ connectionString: ownerUrl });
  await db.connect();
  try {
    await db.query("select pg_advisory_lock(727301)");
    const ident = pg.escapeIdentifier(role);
    const known = await db.query("select rolsuper, rolbypassrls from pg_roles where rolname = $1", [role]);
    if (known.rows[0]?.rolsuper || known.rows[0]?.rolbypassrls)
      throw new Error(`Role ${role} can bypass row-level security. Pick another role.`);
    if (!known.rowCount) {
      await db.query(
        `create role ${ident} login password ${pg.escapeLiteral(password)} nosuperuser nocreatedb nocreaterole noinherit`,
      );
    }
    await db.query(
      "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
    );
    const done = new Set((await db.query("select name from schema_migrations")).rows.map((r) => r.name));
    for (const name of (await readdir(DIR)).filter((f) => f.endsWith(".sql")).sort()) {
      if (done.has(name)) continue;
      const sql = (await readFile(path.join(DIR, name), "utf8")).replaceAll("{{app}}", ident);
      await db.query("begin");
      try {
        await db.query(sql);
        await db.query("insert into schema_migrations (name) values ($1)", [name]);
        await db.query("commit");
      } catch (e) {
        await db.query("rollback");
        throw e;
      }
      console.log(`applied ${name}`);
    }
  } finally {
    await db.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { DATABASE_MIGRATION_URL: owner, DATABASE_URL: runtime } = process.env;
  if (!owner || !runtime) throw new Error("Set DATABASE_MIGRATION_URL and DATABASE_URL");
  await migrate(owner, runtime);
  console.log("database is up to date");
}
