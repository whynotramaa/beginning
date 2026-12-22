import { withActor, type Actor, type Q } from "../db";
import { AppError } from "../errors";
import { addDays, at, today } from "../format";
import { openIntervals } from "./booking";
import { assertPatient, doctorIds, guardianIds, notify } from "./common";

export type Message = { id: string; from_doctor: boolean; body: string; created_at: Date; read_at: Date | null };

export async function communication(q: Q, now = new Date()) {
  const day = today(now);
  for (let i = 0; i < 14; i++) {
    const d = addDays(day, i);
    for (const s of await openIntervals(q, d, "communication")) {
      const from = at(d, s.opens),
        to = at(d, s.closes);
      if (now >= from && now < to) return { open: true, from, to };
      if (from > now) return { open: false, from, to };
    }
  }
  return { open: false, from: null, to: null };
}

export const hasVisited = async (q: Q, patientId: string) =>
  (
    await q`select 1 from appointments where patient_id = ${patientId} and status not in ('CANCELLED', 'NO_SHOW')
    union all select 1 from queue_entries where patient_id = ${patientId} limit 1`
  ).length > 0;

export const sendMessage = (actor: Actor, patientId: string, body: string) =>
  withActor(actor, async (q) => {
    await assertPatient(q, actor, patientId);
    if (!actor.doctor) {
      if (!(await hasVisited(q, patientId)))
        throw new AppError("NO_RELATIONSHIP", "Book a visit first. Messages open once you have one.");
      if (!(await communication(q)).open) throw new AppError("CLOSED", "The doctor is not taking messages right now.");
    }
    const [m] = await q<{ id: string }>`insert into messages (patient_id, sender_id, from_doctor, body)
    values (${patientId}, ${actor.userId}, ${Boolean(actor.doctor)}, ${body}) returning id`;
    if (actor.doctor)
      await notify(q, await guardianIds(q, patientId), "message", {}, "/patient/ask", `message:${m!.id}`);
    else await notify(q, await doctorIds(q), "staff_message", {}, `/doctor/messages/${patientId}`, `message:${m!.id}`);
  });

export async function thread(q: Q, actor: Actor, patientId: string) {
  await assertPatient(q, actor, patientId);
  const rows =
    await q<Message>`select * from messages where patient_id = ${patientId} order by created_at desc limit 200`;
  await q`update messages set read_at = now() where patient_id = ${patientId} and from_doctor = ${!actor.doctor} and read_at is null`;
  return rows.reverse();
}
