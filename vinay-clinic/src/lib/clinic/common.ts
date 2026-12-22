import { PUBLIC, withActor, type Actor, type Q } from "../db";
import { AppError } from "../errors";

export const audit = (q: Q, actor: Actor, action: string, entity = "", id: string | number = "") =>
  q`insert into audit_events (actor, action, entity, entity_id) values (${actor.userId}, ${action}, ${entity}, ${String(id)})`;

export async function limit(key: string, max: number, windowSeconds: number) {
  const [row] = await withActor(
    PUBLIC,
    (q) => q<{ count: number }>`
    insert into action_limits (key) values (${key})
    on conflict (key) do update set
      count = case when action_limits.window_start < now() - make_interval(secs => ${windowSeconds}) then 1 else action_limits.count + 1 end,
      window_start = case when action_limits.window_start < now() - make_interval(secs => ${windowSeconds}) then now() else action_limits.window_start end
    returning count`,
  );
  if (row && row.count > max)
    throw new AppError("RATE_LIMITED", "Too many attempts. Please wait a while and try again.");
}

const EMAILED = new Set([
  "booked",
  "cancelled",
  "rescheduled",
  "reminder",
  "released",
  "follow_up",
  "message",
  "session",
  "session_reminder",
  "membership",
]);

export async function notify(
  q: Q,
  to: string[],
  kind: string,
  params: Record<string, unknown>,
  href: string,
  key: string,
) {
  const [before] = await q<{ v: string }>`select coalesce(current_setting('app.system', true), 'off') as v`;
  await q`select set_config('app.system', 'on', true)`;
  for (const user of new Set(to)) {
    if (EMAILED.has(kind)) {
      const queued = await q`insert into outbox (dedupe_key, user_id, kind, params, href)
        select ${`${key}:${user}`}, id, ${kind}, ${params}, ${href} from "user" where id = ${user} on conflict (dedupe_key) do nothing returning id`;
      if (!queued.length) continue;
    }
    await q`insert into notifications (user_id, kind, params, href) values (${user}, ${kind}, ${params}, ${href})`;
  }
  await q`select set_config('app.system', ${before?.v || "off"}, true)`;
}

export const doctorIds = async (q: Q) =>
  (await q<{ id: string }>`select id from "user" where role like '%DOCTOR%'`).map((r) => r.id);

export const guardianIds = async (q: Q, patientId: string) =>
  (
    await q<{
      user_id: string;
    }>`select user_id from patient_links where patient_id = ${patientId} and revoked_at is null`
  ).map((r) => r.user_id);

export async function assertPatient(q: Q, actor: Actor, patientId: string) {
  if (actor.doctor) {
    if ((await q`select 1 from patients where id = ${patientId}`).length) return;
  } else {
    const [row] = await q<{ ok: boolean }>`select app_has_patient(${patientId}) as ok`;
    if (row?.ok) return;
  }
  throw new AppError("NOT_FOUND", "We could not find that patient profile.");
}

export function assertDoctor(actor: Actor) {
  if (!actor.doctor) throw new AppError("FORBIDDEN", "You do not have access to this.");
}
export function assertAdmin(actor: Actor) {
  if (!actor.admin) throw new AppError("FORBIDDEN", "You do not have access to this.");
}
