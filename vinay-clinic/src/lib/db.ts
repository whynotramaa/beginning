import pg from "pg";

pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

const store = globalThis as unknown as { clinicPool?: pg.Pool };

export function pool() {
  if (!store.clinicPool) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
    store.clinicPool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10, idleTimeoutMillis: 20_000 });
    store.clinicPool.on("error", (e) => console.error("idle database client error", e.message));
  }
  return store.clinicPool;
}

export type Actor = { userId: string | null; doctor?: boolean; admin?: boolean; system?: boolean };
export const SYSTEM: Actor = { userId: null, system: true };
export const PUBLIC: Actor = { userId: null };

export type Q = <T = any>(text: TemplateStringsArray, ...values: unknown[]) => Promise<T[]>;

const tag =
  (client: pg.PoolClient): Q =>
  async (text, ...values) =>
    (
      await client.query(
        text.reduce((sql, part, i) => `${sql}$${i}${part}`),
        values,
      )
    ).rows;

const setActor = (q: Q, a: Actor) => q`select
  set_config('app.user_id', ${a.userId ?? ""}, true),
  set_config('app.doctor', ${a.doctor ? "on" : "off"}, true),
  set_config('app.admin', ${a.admin ? "on" : "off"}, true),
  set_config('app.system', ${a.system ? "on" : "off"}, true)`;

export async function withActor<T>(actor: Actor, fn: (q: Q) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  let broken = false;
  try {
    await client.query("begin");
    const q = tag(client);
    await setActor(q, actor);
    const out = await fn(q);
    await client.query("commit");
    return out;
  } catch (e) {
    await client.query("rollback").catch(() => {
      broken = true;
    });
    throw e;
  } finally {
    client.release(broken);
  }
}
