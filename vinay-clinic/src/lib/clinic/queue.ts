import { SYSTEM, withActor, type Actor, type Q } from "../db";
import { AppError } from "../errors";
import { addDays, today, token } from "../format";
import { assertDoctor, assertPatient, audit, doctorIds, guardianIds, notify } from "./common";

export type Entry = {
  id: string;
  day: string;
  token: number;
  patient_id: string;
  patient_name: string;
  appointment_id: string | null;
  status: string;
  urgent_at: Date | null;
  checked_in_at: Date;
  called_at: Date | null;
  started_at: Date | null;
  encounter_id: string | null;
};
export type Action = "call" | "start" | "skip" | "recall" | "complete" | "cancel";

export const TRANSITIONS: Record<Action, { from: string[]; to: string }> = {
  call: { from: ["WAITING"], to: "CALLED" },
  recall: { from: ["SKIPPED"], to: "CALLED" },
  start: { from: ["CALLED"], to: "IN_CONSULTATION" },
  skip: { from: ["CALLED"], to: "SKIPPED" },
  complete: { from: ["IN_CONSULTATION"], to: "COMPLETED" },
  cancel: { from: ["WAITING", "CALLED", "SKIPPED"], to: "CANCELLED" },
};

const lockDay = (q: Q, day: string) => q`select pg_advisory_xact_lock(815, hashtext(${day}))`;

export const checkIn = (actor: Actor, input: { patientId: string; appointmentId?: string }) =>
  withActor(actor, async (q) => {
    assertDoctor(actor);
    await assertPatient(q, actor, input.patientId);
    const day = today();
    await lockDay(q, day);
    if (
      (
        await q`select 1 from queue_entries where day = ${day} and patient_id = ${input.patientId}
      and status in ('WAITING', 'CALLED', 'IN_CONSULTATION', 'SKIPPED')`
      ).length
    ) {
      throw new AppError("ALREADY_QUEUED", "This patient already has a token in today's queue.");
    }
    if (input.appointmentId) {
      const [a] = await q<{ starts_at: Date }>`update appointments set status = 'CHECKED_IN'
      where id = ${input.appointmentId} and patient_id = ${input.patientId} and status = 'BOOKED' returning starts_at`;
      if (!a) throw new AppError("INVALID_STATE", "This visit cannot be checked in.");
      if (today(a.starts_at) !== day) throw new AppError("INVALID_STATE", "This visit is not booked for today.");
      await q`insert into appointment_events (appointment_id, patient_id, kind, actor)
      values (${input.appointmentId}, ${input.patientId}, 'CHECKED_IN', ${actor.userId})`;
    }
    const [counter] = await q<{ last: number }>`insert into token_counters (day, last) values (${day}, 1)
    on conflict (day) do update set last = token_counters.last + 1 returning last`;
    const [entry] = await q<{
      id: string;
      token: number;
    }>`insert into queue_entries (day, token, patient_id, appointment_id)
    values (${day}, ${counter!.last}, ${input.patientId}, ${input.appointmentId ?? null}) returning id, token`;
    await q`insert into queue_events (entry_id, to_status, actor) values (${entry!.id}, 'WAITING', ${actor.userId})`;
    await notify(
      q,
      await guardianIds(q, input.patientId),
      "token",
      { token: token(entry!.token) },
      "/patient",
      `token:${entry!.id}`,
    );
    return entry!;
  });

const ORDER_SQL = (q: Q, day: string) => q<{ id: string }>`select id from queue_entries
  where day = ${day} and status = 'WAITING' order by urgent_at nulls last, checked_in_at, token`;

export const callNext = (actor: Actor) =>
  withActor(actor, async (q) => {
    assertDoctor(actor);
    await lockDay(q, today());
    const [next] = await ORDER_SQL(q, today());
    if (!next) throw new AppError("EMPTY", "Nobody is waiting.");
    await move(q, actor, next.id, "call");
  });

export const transition = (actor: Actor, entryId: string, action: Action) =>
  withActor(actor, async (q) => {
    assertDoctor(actor);
    await lockDay(q, today());
    return move(q, actor, entryId, action);
  });

export async function move(q: Q, actor: Actor, entryId: string, action: Action): Promise<string | null> {
  const rule = TRANSITIONS[action];
  const [e] = await q<Entry>`select * from queue_entries where id = ${entryId} for update`;
  if (!e) throw new AppError("NOT_FOUND", "That queue entry does not exist.");
  if (!rule.from.includes(e.status))
    throw new AppError("INVALID_STATE", "The queue has changed. Refresh and try again.");
  if (
    rule.to === "CALLED" &&
    (await q`select 1 from queue_entries where day = ${e.day} and status = 'CALLED'`).length
  ) {
    throw new AppError("ALREADY_CALLED", "Another patient has already been called. Start or skip that patient first.");
  }
  if (
    rule.to === "IN_CONSULTATION" &&
    (await q`select 1 from queue_entries where day = ${e.day} and status = 'IN_CONSULTATION'`).length
  ) {
    throw new AppError("BUSY", "Finish the current consultation first.");
  }
  await q`update queue_entries set status = ${rule.to}::text,
    called_at = case when ${rule.to}::text = 'CALLED' then now() else called_at end,
    started_at = case when ${rule.to}::text = 'IN_CONSULTATION' then now() else started_at end,
    completed_at = case when ${rule.to}::text = 'COMPLETED' then now() else completed_at end where id = ${entryId}`;
  await q`insert into queue_events (entry_id, from_status, to_status, actor) values (${entryId}, ${e.status}, ${rule.to}, ${actor.userId})`;
  const linked = { IN_CONSULTATION: "IN_CONSULTATION", COMPLETED: "COMPLETED", CANCELLED: "CANCELLED" }[rule.to];
  if (e.appointment_id && linked) {
    await q`update appointments set status = ${linked} where id = ${e.appointment_id}`;
    await q`insert into appointment_events (appointment_id, patient_id, kind, actor) values (${e.appointment_id}, ${e.patient_id}, ${linked}, ${actor.userId})`;
  }
  if (rule.to === "CALLED") {
    await notify(
      q,
      await guardianIds(q, e.patient_id),
      "called",
      { token: token(e.token) },
      "/patient",
      `called:${entryId}`,
    );
  }
  if (action === "start") {
    const [enc] = await q<{ id: string }>`insert into encounters (patient_id, queue_entry_id, doctor_id)
      values (${e.patient_id}, ${entryId}, ${actor.userId}) returning id`;
    await q`update follow_ups set status = 'DONE' where patient_id = ${e.patient_id} and status = 'OPEN' and due_on <= ${addDays(e.day, 7)}`;
    await audit(q, actor, "encounter.create", "encounter", enc!.id);
    return enc!.id;
  }
  return null;
}

export const todayQueue = (q: Q) => q<Entry>`select e.*, p.full_name as patient_name, n.id as encounter_id
  from queue_entries e join patients p on p.id = e.patient_id left join encounters n on n.queue_entry_id = e.id
  where e.day = ${today()}
  order by array_position(array['IN_CONSULTATION','CALLED','WAITING','SKIPPED','COMPLETED','CANCELLED'], e.status), e.urgent_at nulls last, e.checked_in_at, e.token`;

export type LiveToken = {
  entryId: string;
  patientId: string;
  token: string;
  status: string;
  ahead: number;
  waitMinutes: [number, number] | null;
  urgent: "PENDING" | "APPROVED" | "REJECTED" | null;
  updatedAt: string;
};

export async function liveTokens(actor: Actor): Promise<LiveToken[]> {
  const mine = await withActor(
    actor,
    (q) => q<Entry & { urgent: LiveToken["urgent"] }>`select e.*,
    (select u.status from urgent_requests u where u.entry_id = e.id order by u.created_at desc limit 1) as urgent
    from queue_entries e where e.day = ${today()} and app_has_patient(e.patient_id)
      and e.status in ('WAITING', 'CALLED', 'IN_CONSULTATION', 'SKIPPED') order by e.token`,
  );
  if (!mine.length) return [];
  return withActor(SYSTEM, async (q) => {
    const order = (await ORDER_SQL(q, today())).map((r) => r.id);
    const [stats] = await q<{ active: number; done: number; avg: number | null }>`select
      count(*) filter (where status in ('CALLED', 'IN_CONSULTATION'))::int active,
      count(*) filter (where status = 'COMPLETED')::int done,
      (extract(epoch from avg(completed_at - started_at) filter (where status = 'COMPLETED')) / 60)::float avg
      from queue_entries where day = ${today()}`;
    return mine.map((e) => {
      const ahead = e.status === "WAITING" ? order.indexOf(e.id) + stats!.active : 0;
      const known = e.status === "WAITING" && stats!.done >= 3 && stats!.avg;
      return {
        entryId: e.id,
        patientId: e.patient_id,
        token: token(e.token),
        status: e.status,
        ahead: Math.max(ahead, 0),
        waitMinutes: known
          ? ([Math.round(ahead * stats!.avg! * 0.7), Math.round(ahead * stats!.avg! * 1.4)] as [number, number])
          : null,
        urgent: e.urgent,
        updatedAt: new Date().toISOString(),
      };
    });
  });
}

export const publicBoard = () =>
  withActor(SYSTEM, async (q) => {
    const rows = await q<{ token: number; status: string }>`select token, status from queue_entries
    where day = ${today()} and status in ('WAITING', 'CALLED', 'IN_CONSULTATION') order by urgent_at nulls last, checked_in_at, token`;
    const pick = (s: string) => rows.filter((r) => r.status === s).map((r) => token(r.token));
    return {
      called: pick("CALLED")[0] ?? null,
      inside: pick("IN_CONSULTATION")[0] ?? null,
      waiting: pick("WAITING"),
      updatedAt: new Date().toISOString(),
    };
  });

export const requestUrgent = (actor: Actor, entryId: string, reason: string) =>
  withActor(actor, async (q) => {
    const [e] = await q<Entry>`select * from queue_entries where id = ${entryId} and app_has_patient(patient_id)`;
    if (!e) throw new AppError("NOT_FOUND", "We could not find that token.");
    if (e.status !== "WAITING" || e.day !== today())
      throw new AppError("INVALID_STATE", "Only a waiting token can ask for priority.");
    if ((await q`select 1 from urgent_requests where entry_id = ${entryId}`).length) {
      throw new AppError("DUPLICATE", "A request was already sent for this token.");
    }
    await q`insert into urgent_requests (entry_id, patient_id, reason, created_by) values (${entryId}, ${e.patient_id}, ${reason}, ${actor.userId})`;
    await notify(
      q,
      await doctorIds(q),
      "staff_urgent",
      { token: token(e.token) },
      "/doctor/queue",
      `urgent:${entryId}`,
    );
  });

export const decideUrgent = (actor: Actor, id: string, approve: boolean) =>
  withActor(actor, async (q) => {
    assertDoctor(actor);
    await lockDay(q, today());
    const [r] = await q<{ entry_id: string; patient_id: string; created_at: Date }>`update urgent_requests
    set status = ${approve ? "APPROVED" : "REJECTED"}, decided_by = ${actor.userId}, decided_at = now()
    where id = ${id} and status = 'PENDING' returning entry_id, patient_id, created_at`;
    if (!r) throw new AppError("INVALID_STATE", "This request was already decided.");
    if (approve) {
      const moved =
        await q`update queue_entries set urgent_at = ${r.created_at} where id = ${r.entry_id} and status = 'WAITING' returning id`;
      if (!moved.length) throw new AppError("INVALID_STATE", "This patient is no longer waiting.");
    }
    await notify(
      q,
      await guardianIds(q, r.patient_id),
      approve ? "urgent_yes" : "urgent_no",
      {},
      "/patient",
      `urgent:${id}`,
    );
    await audit(q, actor, approve ? "urgent.approve" : "urgent.reject", "urgent_request", id);
  });

export type Urgent = { id: string; reason: string; token: number; patient_name: string; created_at: Date };
export const pendingUrgent = (
  q: Q,
) => q<Urgent>`select u.id, u.reason, u.created_at, e.token, p.full_name as patient_name
  from urgent_requests u join queue_entries e on e.id = u.entry_id join patients p on p.id = u.patient_id
  where u.status = 'PENDING' and e.day = ${today()} and e.status = 'WAITING' order by u.created_at`;
