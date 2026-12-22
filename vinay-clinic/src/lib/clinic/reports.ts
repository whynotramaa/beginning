import { SYSTEM, withActor, type Actor } from "../db";
import { AppError } from "../errors";
import { addDays, at, today, weekday } from "../format";
import { assertAdmin } from "./common";

export const RANGES = ["today", "week", "month", "custom"] as const;
const isDay = (d?: string) => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)));

export function range(kind: string, from?: string, to?: string): { from: string; to: string } {
  const now = today();
  if (kind === "custom") {
    if (!isDay(from) || !isDay(to) || from! > to! || addDays(from!, 366) < to!)
      throw new AppError("INVALID", "Choose a valid range of up to one year.");
    return { from: from!, to: to! };
  }
  if (kind === "week") return { from: addDays(now, -weekday(now)), to: now };
  if (kind === "month") return { from: `${now.slice(0, 8)}01`, to: now };
  return { from: now, to: now };
}

export type Report = {
  patients: number;
  walk_ins: number;
  completed: number;
  wait_minutes: number | null;
  booked: number;
  cancelled: number;
  no_show: number;
  follow_ups_due: number;
  follow_ups_kept: number;
  received: number;
  outstanding: number;
  medicine_sales: number;
  therapy_done: number;
  members_new: number;
};

export const report = (actor: Actor, r: { from: string; to: string }): Promise<Report> =>
  withActor({ ...SYSTEM, doctor: true }, async (q) => {
    assertAdmin(actor);
    const from = at(r.from, "00:00"),
      to = at(addDays(r.to, 1), "00:00");
    const [row] = await q<Report>`select
    (select count(distinct patient_id) from queue_entries where day between ${r.from} and ${r.to} and status <> 'CANCELLED')::int patients,
    (select count(*) from queue_entries where day between ${r.from} and ${r.to} and appointment_id is null and status <> 'CANCELLED')::int walk_ins,
    (select count(*) from queue_entries where day between ${r.from} and ${r.to} and status = 'COMPLETED')::int completed,
    (select round(extract(epoch from avg(started_at - checked_in_at)) / 60) from queue_entries where day between ${r.from} and ${r.to} and started_at is not null)::int wait_minutes,
    (select count(*) from appointments where starts_at >= ${from} and starts_at < ${to})::int booked,
    (select count(*) from appointments where starts_at >= ${from} and starts_at < ${to} and status = 'CANCELLED')::int cancelled,
    (select count(*) from appointments where starts_at >= ${from} and starts_at < ${to} and status = 'NO_SHOW')::int no_show,
    (select count(*) from follow_ups where due_on between ${r.from} and ${r.to} and status <> 'CANCELLED')::int follow_ups_due,
    (select count(*) from follow_ups where due_on between ${r.from} and ${r.to} and status = 'DONE')::int follow_ups_kept,
    (select coalesce(sum(case kind when 'PAYMENT' then amount_paisa else -amount_paisa end), 0) from payments where created_at >= ${from} and created_at < ${to})::float received,
    (select coalesce(sum(i.total_paisa - coalesce((select sum(case x.kind when 'PAYMENT' then x.amount_paisa else -x.amount_paisa end) from payments x where x.invoice_id = i.id), 0)), 0)
      from invoices i where i.status = 'ISSUED')::float outstanding,
    (select coalesce(sum(i.total_paisa), 0) from dispensing_requests d join invoices i on i.id = d.invoice_id where i.status = 'ISSUED' and d.closed_at >= ${from} and d.closed_at < ${to})::float medicine_sales,
    (select count(*) from therapy_sessions where starts_at >= ${from} and starts_at < ${to} and status = 'COMPLETED')::int therapy_done,
    (select count(*) from memberships where created_at >= ${from} and created_at < ${to})::int members_new`;
    return row!;
  });

export const daily = (actor: Actor, r: { from: string; to: string }) =>
  withActor(SYSTEM, async (q) => {
    assertAdmin(actor);
    return q<{
      day: string;
      patients: number;
    }>`select d::date as day, (select count(*) from queue_entries e where e.day = d::date and e.status <> 'CANCELLED')::int patients
    from generate_series(${r.from}::date, ${r.to}::date, interval '1 day') d order by d`;
  });

export const csvCell = (v: unknown) => {
  const s = String(v ?? "");
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`;
};
