import Link from "next/link";
import { listAppointments } from "@/lib/clinic/booking";
import { dayRange } from "@/lib/clinic/panchakarma";
import { stockAlerts } from "@/lib/clinic/pharmacy";
import { pendingUrgent, todayQueue } from "@/lib/clinic/queue";
import { withActor } from "@/lib/db";
import { fmtDate, today } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { ButtonLink, Card, Empty, Page, Stat } from "@/ui/core";
import { Digits, Live } from "@/ui/interactive";
import { AppointmentRows } from "./appointments/rows";
import { Current, UrgentRequests } from "./queue/parts";

export const metadata = { title: "Overview" };

export default async function Overview() {
  const { actor, features } = await requireStaff();
  const d = await withActor(actor, async (q) => ({
    queue: await todayQueue(q),
    urgent: await pendingUrgent(q),
    visits: await listAppointments(q, { ...dayRange(today()), status: "BOOKED" }),
    due: (
      await q<{ n: number }>`select count(*)::int n from follow_ups where status = 'OPEN' and due_on <= ${today()}`
    )[0]!.n,
    drafts: await q<{
      id: string;
      full_name: string;
      created_at: Date;
    }>`select e.id, p.full_name, e.created_at from encounters e join patients p on p.id = e.patient_id
      left join queue_entries n on n.id = e.queue_entry_id where e.status = 'DRAFT' and n.status is distinct from 'IN_CONSULTATION' order by e.created_at desc limit 5`,
    stock: features.pharmacy ? await stockAlerts(q) : [],
  }));
  const count = (...s: string[]) => d.queue.filter((e) => s.includes(e.status)).length;
  return (
    <Page title="Today" lead={fmtDate(new Date())}>
      <Live every={10_000} />
      <UrgentRequests items={d.urgent} />
      <Current queue={d.queue} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Waiting" value={<Digits value={count("WAITING", "SKIPPED")} />} />
        <Stat label="Seen today" value={<Digits value={count("COMPLETED")} />} />
        <Stat label="Still to arrive" value={<Digits value={d.visits.length} />} />
        <Stat label="Follow-ups due" value={<Digits value={d.due} />} />
      </div>
      <Card
        title="Booked for today"
        action={
          <ButtonLink size="sm" variant="ghost" href="/doctor/appointments">
            All appointments
          </ButtonLink>
        }
      >
        {d.visits.length ? <AppointmentRows visits={d.visits} /> : <Empty title="No more booked visits today" />}
      </Card>
      {(d.drafts.length > 0 || d.stock.length > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          {d.drafts.length > 0 && (
            <Card title="Unfinished records">
              <ul className="rows">
                {d.drafts.map((e) => (
                  <li key={e.id}>
                    <Link href={`/doctor/consultations/${e.id}`} className="flex justify-between gap-4 hover:underline">
                      <span>{e.full_name}</span>
                      <span className="text-ink3">{fmtDate(e.created_at)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {d.stock.length > 0 && (
            <Card
              title="Stock to check"
              action={
                <ButtonLink size="sm" variant="ghost" href="/doctor/pharmacy">
                  Pharmacy
                </ButtonLink>
              }
            >
              <ul className="rows">
                {d.stock.slice(0, 5).map((m) => (
                  <li key={m.id} className="flex justify-between gap-4">
                    <span>{m.name}</span>
                    <span className="text-warn">
                      {m.expired
                        ? `${m.expired} expired`
                        : m.usable < m.reorder_level
                          ? `${m.usable} left`
                          : `${m.soon} expiring soon`}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </Page>
  );
}
