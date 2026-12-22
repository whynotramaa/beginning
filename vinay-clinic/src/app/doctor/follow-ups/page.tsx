import Link from "next/link";
import { withActor } from "@/lib/db";
import { fmtDate, today } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { Avatar, Badge, Card, Empty, Page } from "@/ui/core";
import { ActionForm, Hidden, Submit } from "@/ui/form";
import { closeFollowUp } from "../daily";

export const metadata = { title: "Follow-ups" };
type Row = {
  id: string;
  patient_id: string;
  full_name: string;
  phone: string | null;
  due_on: string;
  note: string;
  urgent: boolean;
  booked: boolean;
};

export default async function FollowUps() {
  const { actor } = await requireStaff();
  const rows = await withActor(
    actor,
    (q) => q<Row>`select f.*, p.full_name, p.phone,
    exists (select 1 from appointments a where a.patient_id = p.id and a.status = 'BOOKED' and a.starts_at > now()) booked
    from follow_ups f join patients p on p.id = f.patient_id where f.status = 'OPEN' order by f.urgent desc, f.due_on limit 200`,
  );
  const groups = [
    ["Overdue", rows.filter((r) => r.due_on < today())],
    ["Today", rows.filter((r) => r.due_on === today())],
    ["Coming up", rows.filter((r) => r.due_on > today())],
  ] as const;
  return (
    <Page title="Follow-ups" lead="Patients you asked to come back.">
      {!rows.length && (
        <Card>
          <Empty title="No open follow-ups" />
        </Card>
      )}
      {groups.map(
        ([title, list]) =>
          list.length > 0 && (
            <Card key={title} title={`${title} (${list.length})`}>
              <ul className="rows">
                {list.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-center gap-3">
                    <Avatar seed={f.patient_id} size={40} />
                    <span className="min-w-44 flex-1">
                      <Link href={`/doctor/patients/${f.patient_id}`} className="font-medium hover:underline">
                        {f.full_name}
                      </Link>
                      <span className="block text-ink2">
                        {fmtDate(f.due_on)}
                        {f.note && `. ${f.note}`}
                      </span>
                    </span>
                    {f.urgent && <Badge tone="live">Important</Badge>}
                    <Badge tone={f.booked ? "good" : undefined}>{f.booked ? "Visit booked" : "Not booked"}</Badge>
                    {f.phone && (
                      <a className="underline" href={`tel:${f.phone}`}>
                        {f.phone}
                      </a>
                    )}
                    <ActionForm action={closeFollowUp} className="flex gap-2">
                      <Hidden id={f.id} />
                      <Submit variant="soft" name="status" value="DONE">
                        Done
                      </Submit>
                      <Submit variant="ghost" name="status" value="CANCELLED">
                        Dismiss
                      </Submit>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            </Card>
          ),
      )}
    </Page>
  );
}
