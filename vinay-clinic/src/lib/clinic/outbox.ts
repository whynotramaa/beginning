import { SYSTEM, withActor } from "../db";
import { sendEmail } from "../email";
import { addDays, at, today } from "../format";
import { notice } from "../notices";
import { guardianIds, notify } from "./common";

type Job = {
  id: number;
  kind: string;
  params: Record<string, string>;
  href: string;
  attempts: number;
  dedupe_key: string;
  email: string;
  wanted: boolean;
  language: string;
};
const MAX_ATTEMPTS = 6;

export async function flushOutbox(batch = 20) {
  const jobs = await withActor(
    SYSTEM,
    (q) => q<Job>`with due as (
      select id from outbox where status = 'PENDING' and next_attempt_at <= now() order by id limit ${batch} for update skip locked
    ) update outbox o set attempts = attempts + 1, next_attempt_at = now() + interval '2 minutes'
    from due, "user" u where o.id = due.id and u.id = o.user_id
    returning o.id, o.kind, o.params, o.href, o.attempts, o.dedupe_key, u.email, u."emailUpdates" as wanted, coalesce(u.language, 'en') as language`,
  );
  let sent = 0;
  for (const j of jobs) {
    try {
      const n = notice(j.kind, j.params, j.language);
      if (j.wanted)
        await sendEmail({
          to: j.email,
          subject: n.title,
          body: n.body,
          key: `outbox-${j.id}`,
          action: { label: n.open, url: new URL(j.href, process.env.BETTER_AUTH_URL).href },
        });
      await withActor(
        SYSTEM,
        (q) => q`update outbox set status = 'SENT', sent_at = now(), last_error = null where id = ${j.id}`,
      );
      if (j.wanted) sent++;
    } catch (e) {
      const dead = j.attempts >= MAX_ATTEMPTS;
      await withActor(
        SYSTEM,
        (
          q,
        ) => q`update outbox set status = ${dead ? "DEAD" : "PENDING"}, last_error = ${String((e as Error).message).slice(0, 300)},
        next_attempt_at = now() + make_interval(mins => ${2 ** j.attempts}) where id = ${j.id}`,
      );
    }
  }
  return { claimed: jobs.length, sent };
}

export const queueReminders = (now = new Date()) =>
  withActor(SYSTEM, async (q) => {
    const tomorrow = addDays(today(now), 1);
    const visits = await q<{
      id: string;
      patient_id: string;
      starts_at: Date;
      reference: string;
    }>`select id, patient_id, starts_at, reference
    from appointments where status = 'BOOKED' and starts_at >= ${at(tomorrow, "00:00")} and starts_at < ${at(addDays(tomorrow, 1), "00:00")}`;
    for (const v of visits) {
      await notify(
        q,
        await guardianIds(q, v.patient_id),
        "reminder",
        { when: v.starts_at.toISOString(), reference: v.reference },
        "/patient/appointments",
        `reminder:${v.id}:${v.starts_at.getTime()}`,
      );
    }
    const due = await q<{
      encounter_id: string;
      patient_id: string;
      due_on: string;
    }>`select encounter_id, patient_id, due_on
    from follow_ups where status = 'OPEN' and due_on between ${today(now)} and ${tomorrow}`;
    for (const f of due) {
      await notify(
        q,
        await guardianIds(q, f.patient_id),
        "follow_up",
        { day: f.due_on },
        "/patient/book",
        `follow_up:${f.encounter_id}:${f.due_on}`,
      );
    }
    const therapy = await q<{
      id: string;
      patient_id: string;
      starts_at: Date;
    }>`select id, patient_id, starts_at from therapy_sessions
    where status = 'SCHEDULED' and starts_at >= ${at(tomorrow, "00:00")} and starts_at < ${at(addDays(tomorrow, 1), "00:00")}`;
    for (const s of therapy) {
      await notify(
        q,
        await guardianIds(q, s.patient_id),
        "session_reminder",
        { when: s.starts_at.toISOString() },
        "/patient/therapy",
        `session_reminder:${s.id}`,
      );
    }
    const ending = await q<{
      id: string;
      patient_id: string;
      ends_on: string;
    }>`select id, patient_id, ends_on from memberships
    where status = 'ACTIVE' and ends_on between ${today(now)} and ${addDays(today(now), 14)}`;
    for (const m of ending) {
      await notify(
        q,
        await guardianIds(q, m.patient_id),
        "membership",
        { day: m.ends_on },
        "/patient/packages",
        `membership:${m.id}`,
      );
    }
    await q`delete from action_limits where window_start < now() - interval '2 days'`;
    return visits.length + due.length + therapy.length + ending.length;
  });
