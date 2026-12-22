import { randomBytes } from "node:crypto";
import { SYSTEM, withActor, type Actor, type Q } from "../db";
import { AppError } from "../errors";
import { addDays, at, today, weekday } from "../format";
import { assertDoctor, assertPatient, audit, doctorIds, guardianIds, notify } from "./common";
import { policy } from "./settings";

export type Service = {
  id: string;
  name_en: string;
  name_ne: string;
  description_en: string;
  description_ne: string;
  duration_minutes: number;
  price_paisa: number;
  online: boolean;
  active: boolean;
};
export type Appointment = {
  id: string;
  reference: string;
  patient_id: string;
  patient_name: string;
  service_id: string;
  name_en: string;
  name_ne: string;
  starts_at: Date;
  ends_at: Date;
  status: string;
  reason: string;
};
type Interval = { opens: string; closes: string };

export async function openIntervals(q: Q, day: string, kind: "consultation" | "communication"): Promise<Interval[]> {
  const exceptions = await q<{ opens: string | null; closes: string | null }>`
    select opens, closes from availability_exceptions where day = ${day} and kind = ${kind} order by opens`;
  if (exceptions.length) {
    if (exceptions.some((e) => !e.opens)) return [];
    return exceptions as Interval[];
  }
  return q<Interval>`select opens, closes from availability_rules where weekday = ${weekday(day)} and kind = ${kind} order by opens`;
}

export async function freeSlots(
  day: string,
  serviceId: string,
  opts: { staff?: boolean; now?: Date } = {},
): Promise<Date[]> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new AppError("INVALID_DATE", "Choose a valid date.");
  const now = opts.now ?? new Date();
  return withActor(SYSTEM, async (q) => {
    const [service] = await q<Service>`select * from services where id = ${serviceId} and active`;
    if (!service || (!service.online && !opts.staff))
      throw new AppError("SERVICE_CLOSED", "That service is not open for booking.");
    const rules = await policy(q);
    if (day < today(now) || (!opts.staff && day > addDays(today(now), rules.horizonDays))) return [];
    const earliest = now.getTime() + (opts.staff ? 0 : rules.leadMinutes * 60_000);
    const busy = await q<{ starts_at: Date; ends_at: Date }>`select starts_at, ends_at from appointments
      where status in ('BOOKED', 'CHECKED_IN', 'IN_CONSULTATION') and starts_at < ${at(addDays(day, 1), "00:00")} and ends_at > ${at(day, "00:00")}`;
    const length = service.duration_minutes * 60_000;
    const out: Date[] = [];
    for (const span of await openIntervals(q, day, "consultation")) {
      const end = at(day, span.closes).getTime();
      for (let t = at(day, span.opens).getTime(); t + length <= end; t += length) {
        if (t >= earliest && !busy.some((b) => b.starts_at.getTime() < t + length && b.ends_at.getTime() > t))
          out.push(new Date(t));
      }
    }
    return out;
  });
}

async function claimSlot(startsAt: Date, serviceId: string, staff?: boolean) {
  const open = Number.isNaN(startsAt.getTime()) ? [] : await freeSlots(today(startsAt), serviceId, { staff });
  if (!open.some((s) => s.getTime() === startsAt.getTime())) throw taken();
}
const taken = () => new AppError("SLOT_UNAVAILABLE", "That time is no longer available. Please choose another.");
const guardOverlap = async <T>(work: Promise<T>) => {
  try {
    return await work;
  } catch (e) {
    if ((e as { code?: string }).code === "23P01") throw taken();
    throw e;
  }
};

export async function book(
  actor: Actor,
  input: { patientId: string; serviceId: string; startsAt: Date; reason: string; requestKey: string },
) {
  const prior = await withActor(actor, async (q) => {
    await assertPatient(q, actor, input.patientId);
    return q<{
      id: string;
    }>`select id from appointments where request_key = ${input.requestKey} and patient_id = ${input.patientId}`;
  });
  if (prior[0]) return prior[0].id;
  await claimSlot(input.startsAt, input.serviceId, actor.doctor);

  return guardOverlap(
    withActor(actor, async (q) => {
      await q`select pg_advisory_xact_lock(hashtext(${input.patientId}))`;
      const [again] = await q<{ id: string }>`select id from appointments where request_key = ${input.requestKey}`;
      if (again) return again.id;
      if (!actor.doctor) {
        const [row] = await q<{ n: number }>`select count(*)::int n from appointments
        where patient_id = ${input.patientId} and status = 'BOOKED' and starts_at > now()`;
        if (row && row.n >= (await policy(q)).maxUpcoming) {
          throw new AppError("TOO_MANY", "This patient already has the maximum number of upcoming visits.");
        }
      }
      const [created] = await q<{ id: string; reference: string }>`
      insert into appointments (reference, patient_id, service_id, starts_at, ends_at, reason, request_key, created_by)
      select ${`VC-${randomBytes(4).toString("hex").toUpperCase()}`}, ${input.patientId}, s.id, ${input.startsAt},
        ${input.startsAt}::timestamptz + make_interval(mins => s.duration_minutes), ${input.reason}, ${input.requestKey}, ${actor.userId}
      from services s where s.id = ${input.serviceId} returning id, reference`;
      if (!created) throw taken();
      await log(q, actor, created.id, input.patientId, "BOOKED", null, input.startsAt);
      await tell(q, input.patientId, "booked", created.id, input.startsAt, created.reference);
      return created.id;
    }),
  );
}

const log = (q: Q, actor: Actor, id: string, patientId: string, kind: string, from: Date | null, to: Date | null) =>
  q`insert into appointment_events (appointment_id, patient_id, kind, from_starts_at, to_starts_at, actor)
    values (${id}, ${patientId}, ${kind}, ${from}, ${to}, ${actor.userId})`;

async function tell(q: Q, patientId: string, kind: string, id: string, when: Date, reference: string) {
  const key = `${kind}:${id}:${when.getTime()}`;
  const params = { when: when.toISOString(), reference };
  await notify(q, await guardianIds(q, patientId), kind, params, "/patient/appointments", key);
  await notify(q, await doctorIds(q), `staff_${kind}`, params, "/doctor/appointments", key);
}

async function changeable(q: Q, actor: Actor, id: string) {
  const [a] = await q<Appointment>`select * from appointments where id = ${id} for update`;
  if (!a) throw new AppError("NOT_FOUND", "We could not find that visit.");
  if (a.status !== "BOOKED") throw new AppError("INVALID_STATE", "This visit can no longer be changed.");
  if (!actor.doctor && a.starts_at.getTime() - Date.now() < (await policy(q)).cancelHours * 3_600_000) {
    throw new AppError("TOO_LATE", "It is too close to the visit to change it online. Please contact the clinic.");
  }
  return a;
}

export const cancel = (actor: Actor, id: string) =>
  withActor(actor, async (q) => {
    const a = await changeable(q, actor, id);
    await q`update appointments set status = 'CANCELLED' where id = ${id}`;
    await log(q, actor, id, a.patient_id, "CANCELLED", a.starts_at, null);
    await tell(q, a.patient_id, "cancelled", id, a.starts_at, a.reference);
  });

export async function reschedule(actor: Actor, id: string, startsAt: Date) {
  const serviceId = await withActor(actor, async (q) => (await changeable(q, actor, id)).service_id);
  await claimSlot(startsAt, serviceId, actor.doctor);
  await guardOverlap(
    withActor(actor, async (q) => {
      const a = await changeable(q, actor, id);
      await q`update appointments set starts_at = ${startsAt}, ends_at = ${startsAt}::timestamptz + (ends_at - starts_at) where id = ${id}`;
      await log(q, actor, id, a.patient_id, "RESCHEDULED", a.starts_at, startsAt);
      await tell(q, a.patient_id, "rescheduled", id, startsAt, a.reference);
    }),
  );
}

export const markNoShow = (actor: Actor, id: string) =>
  withActor(actor, async (q) => {
    assertDoctor(actor);
    const a = await changeable(q, actor, id);
    if (a.starts_at > new Date()) throw new AppError("INVALID_STATE", "The visit time has not passed yet.");
    await q`update appointments set status = 'NO_SHOW' where id = ${id}`;
    await log(q, actor, id, a.patient_id, "NO_SHOW", a.starts_at, null);
    await audit(q, actor, "appointment.no_show", "appointment", id);
  });

export const listAppointments = (
  q: Q,
  f: { patientId?: string; from?: Date; to?: Date; status?: string; search?: string; limit?: number },
) =>
  q<Appointment>`select a.*, p.full_name as patient_name, s.name_en, s.name_ne from appointments a
    join patients p on p.id = a.patient_id join services s on s.id = a.service_id
    where (${f.patientId ?? null}::uuid is null or a.patient_id = ${f.patientId ?? null}::uuid)
      and (${f.from ?? null}::timestamptz is null or a.starts_at >= ${f.from ?? null}::timestamptz)
      and (${f.to ?? null}::timestamptz is null or a.starts_at < ${f.to ?? null}::timestamptz)
      and (${f.status ?? null}::text is null or a.status = ${f.status ?? null}::text)
      and (${f.search ?? null}::text is null or p.full_name ilike '%' || ${f.search ?? null}::text || '%')
    order by a.starts_at limit ${f.limit ?? 200}`;
