import Link from "next/link";
import { communication } from "@/lib/clinic/messages";
import { withActor } from "@/lib/db";
import { fmtDateTime, fmtTime } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { Alert, Avatar, Badge, Card, Empty, Page } from "@/ui/core";
import { Live } from "@/ui/interactive";

export const metadata = { title: "Messages" };
type Row = {
  patient_id: string;
  full_name: string;
  body: string;
  from_doctor: boolean;
  created_at: Date;
  unread: number;
};

export default async function Messages() {
  const { actor } = await requireStaff();
  const { rows, hours } = await withActor(actor, async (q) => ({
    hours: await communication(q),
    rows: await q<Row>`
    select * from (select distinct on (m.patient_id) m.patient_id, p.full_name, m.body, m.from_doctor, m.created_at,
      (select count(*) from messages u where u.patient_id = m.patient_id and not u.from_doctor and u.read_at is null)::int unread
      from messages m join patients p on p.id = m.patient_id order by m.patient_id, m.created_at desc) x order by unread > 0 desc, created_at desc limit 200`,
  }));
  return (
    <Page title="Messages">
      <Live every={15_000} />
      <Alert
        tone={hours.open ? "good" : undefined}
        title={
          hours.open
            ? `Patients can write until ${fmtTime(hours.to!)}`
            : hours.from
              ? `Patients can write again ${fmtDateTime(hours.from)}`
              : "No messaging hours are set"
        }
      >
        You can reply at any time.
      </Alert>
      <Card>
        {rows.length ? (
          <ul className="rows">
            {rows.map((r) => (
              <li key={r.patient_id}>
                <Link href={`/doctor/messages/${r.patient_id}`} className="flex items-center gap-4">
                  <Avatar seed={r.patient_id} />
                  <span className="min-w-0 flex-1">
                    <span className={`block ${r.unread ? "font-semibold" : "font-medium"}`}>{r.full_name}</span>
                    <span className="block truncate text-ink2">
                      {r.from_doctor && "You: "}
                      {r.body}
                    </span>
                  </span>
                  {r.unread > 0 && <Badge tone="accent">{r.unread} new</Badge>}
                  <span className="text-label text-ink3 max-sm:hidden">{fmtDateTime(r.created_at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No messages yet" />
        )}
      </Card>
    </Page>
  );
}
