import { withActor, type Actor, type Q } from "../db";
import { AppError } from "../errors";
import { addDays, at, today } from "../format";
import { openIntervals } from "./booking";
import { assertDoctor, audit, guardianIds, notify } from "./common";

export type Therapy = {
  id: string;
  name: string;
  description: string;
  preparation_en: string;
  preparation_ne: string;
  requirements: string;
  duration_minutes: number;
  price_paisa: number;
  active: boolean;
};
export type Resource = { id: string; kind: "room" | "therapist"; name: string; active: boolean; therapies: string[] };
export type Plan = {
  id: string;
  patient_id: string;
  patient_name: string;
  therapy_id: string;
  therapy: string;
  duration_minutes: number;
  sessions: number;
  completed: number;
  scheduled: number;
  valid_until: string;
  invoice_id: string | null;
  total_paisa: number;
  paid_paisa: number;
  preparation_en: string;
  preparation_ne: string;
};
export type Session = {
  id: string;
  plan_id: string;
  patient_name: string;
  therapy: string;
  room: string;
  therapist: string;
  starts_at: Date;
  ends_at: Date;
  prepared: boolean;
  status: string;
  note: string;
};

export const plans = (
  q: Q,
  patientId?: string,
) => q<Plan>`select l.*, p.full_name as patient_name, t.name as therapy, t.duration_minutes,
    t.preparation_en, t.preparation_ne,
    (select count(*) from therapy_sessions s where s.plan_id = l.id and s.status = 'COMPLETED')::int completed,
    (select count(*) from therapy_sessions s where s.plan_id = l.id and s.status = 'SCHEDULED')::int scheduled,
    coalesce(i.total_paisa, 0) total_paisa,
    coalesce((select sum(case x.kind when 'PAYMENT' then x.amount_paisa else -x.amount_paisa end) from payments x where x.invoice_id = l.invoice_id), 0)::int paid_paisa
  from therapy_plans l join patients p on p.id = l.patient_id join therapies t on t.id = l.therapy_id left join invoices i on i.id = l.invoice_id
  where (${patientId ?? null}::uuid is null or l.patient_id = ${patientId ?? null}::uuid) order by l.created_at desc limit 100`;

export const sessions = (
  q: Q,
  f: { from: Date; to: Date; patientId?: string },
) => q<Session>`select s.*, p.full_name as patient_name,
    t.name as therapy, r.name as room, h.name as therapist
  from therapy_sessions s join patients p on p.id = s.patient_id join therapy_plans l on l.id = s.plan_id join therapies t on t.id = l.therapy_id
  join therapy_resources r on r.id = s.room_id join therapy_resources h on h.id = s.therapist_id
  where s.starts_at >= ${f.from} and s.starts_at < ${f.to} and s.status <> 'CANCELLED'
    and (${f.patientId ?? null}::uuid is null or s.patient_id = ${f.patientId ?? null}::uuid) order by s.starts_at`;

export const resources = (
  q: Q,
) => q<Resource>`select r.*, coalesce(array_agg(t.therapy_id::text) filter (where t.therapy_id is not null), '{}') therapies
  from therapy_resources r left join therapist_therapies t on t.therapist_id = r.id group by r.id order by r.kind, r.name`;

export const createPlan = (
  actor: Actor,
  i: { patientId: string; therapyId: string; sessions: number; validUntil: string; price: number },
) =>
  withActor(actor, async (q) => {
    assertDoctor(actor);
    if (i.validUntil < today()) throw new AppError("INVALID", "The end date is in the past.");
    const [t] = await q<Therapy>`select * from therapies where id = ${i.therapyId} and active`;
    if (!t) throw new AppError("NOT_FOUND", "That therapy is not offered.");
    const [inv] = await q<{ id: string }>`insert into invoices (patient_id, total_paisa, status, issued_at, created_by)
      values (${i.patientId}, ${i.price}, 'ISSUED', now(), ${actor.userId}) returning id`;
    await q`insert into invoice_items (invoice_id, description, quantity, unit_paisa)
      values (${inv!.id}, ${`${t.name}, ${i.sessions} sessions`}, 1, ${i.price})`;
    const [plan] = await q<{
      id: string;
    }>`insert into therapy_plans (patient_id, therapy_id, sessions, valid_until, invoice_id)
      values (${i.patientId}, ${i.therapyId}, ${i.sessions}, ${i.validUntil}, ${inv!.id}) returning id`;
    await audit(q, actor, "therapy.plan", "therapy_plan", plan!.id);
    return plan!.id;
  });

export async function scheduleSession(
  actor: Actor,
  i: { planId: string; roomId: string; therapistId: string; day: string; time: string },
) {
  try {
    await withActor(actor, async (q) => {
      assertDoctor(actor);
      const [plan] = await q<{
        patient_id: string;
        therapy_id: string;
        sessions: number;
        valid_until: string;
      }>`select * from therapy_plans where id = ${i.planId} for update`;
      if (!plan) throw new AppError("NOT_FOUND", "We could not find that plan.");
      const [t] = await q<Therapy>`select * from therapies where id = ${plan.therapy_id}`;
      const [used] = await q<{
        n: number;
      }>`select count(*)::int n from therapy_sessions where plan_id = ${i.planId} and status <> 'CANCELLED'`;
      if (used!.n >= plan.sessions)
        throw new AppError("PLAN_FULL", "Every session in this plan is already used or scheduled.");
      if (i.day > plan.valid_until) throw new AppError("EXPIRED", "That date is after the plan ends.");
      const start = at(i.day, i.time),
        end = new Date(start.getTime() + t!.duration_minutes * 60_000);
      if (Number.isNaN(start.getTime()) || start < new Date())
        throw new AppError("INVALID", "Choose a time in the future.");
      if (
        !(await openIntervals(q, i.day, "consultation")).some(
          (s) => at(i.day, s.opens) <= start && end <= at(i.day, s.closes),
        )
      ) {
        throw new AppError("CLOSED", "The clinic is closed for part of that session.");
      }
      const fit = await q<{ kind: string }>`select kind from therapy_resources r where active and (
        (id = ${i.roomId} and kind = 'room') or (id = ${i.therapistId} and kind = 'therapist'
          and exists (select 1 from therapist_therapies x where x.therapist_id = r.id and x.therapy_id = ${plan.therapy_id})))`;
      if (fit.length !== 2)
        throw new AppError("INVALID", "Choose an active room and a therapist who gives this therapy.");
      if (
        (
          await q`select 1 from resource_blocks where resource_id in (${i.roomId}, ${i.therapistId}) and starts_at < ${end} and ends_at > ${start}`
        ).length
      ) {
        throw new AppError("BLOCKED", "The room or therapist is marked unavailable then.");
      }
      const [s] = await q<{
        id: string;
      }>`insert into therapy_sessions (plan_id, patient_id, room_id, therapist_id, starts_at, ends_at)
        values (${i.planId}, ${plan.patient_id}, ${i.roomId}, ${i.therapistId}, ${start}, ${end}) returning id`;
      await notify(
        q,
        await guardianIds(q, plan.patient_id),
        "session",
        { when: start.toISOString() },
        "/patient/therapy",
        `session:${s!.id}`,
      );
      await audit(q, actor, "therapy.schedule", "therapy_session", s!.id);
    });
  } catch (e) {
    const busy = { room_busy: "The room", therapist_busy: "The therapist", patient_busy: "The patient" }[
      (e as { constraint?: string }).constraint ?? ""
    ];
    if (busy) throw new AppError("BUSY", `${busy} already has a session at that time.`);
    throw e;
  }
}

export const updateSession = (actor: Actor, id: string, change: "prepared" | "COMPLETED" | "CANCELLED", note = "") =>
  withActor(actor, async (q) => {
    assertDoctor(actor);
    const rows =
      change === "prepared"
        ? await q`update therapy_sessions set prepared = not prepared where id = ${id} and status = 'SCHEDULED' returning id`
        : await q`update therapy_sessions set status = ${change}, note = ${note} where id = ${id} and status = 'SCHEDULED'
        and (${change} <> 'COMPLETED' or starts_at <= now()) returning id`;
    if (!rows.length) throw new AppError("INVALID_STATE", "This session cannot be changed that way yet.");
    await audit(q, actor, `therapy.${change.toLowerCase()}`, "therapy_session", id);
  });

export const dayRange = (day: string, days = 1) => ({ from: at(day, "00:00"), to: at(addDays(day, days), "00:00") });
