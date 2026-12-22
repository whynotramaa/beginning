import Link from "next/link";
import { ChevronRight } from "runeicons-react";
import { listAppointments, type Appointment } from "@/lib/clinic/booking";
import { withActor } from "@/lib/db";
import { fmtDate, fmtTime } from "@/lib/format";
import { i18n } from "@/lib/i18n";
import { requirePatient } from "@/lib/session";
import { Badge, ButtonLink, Card, Empty, Page, type Tone } from "@/ui/core";

export const metadata = { title: "Visits" };
const TONES: Record<string, Tone | undefined> = {
  BOOKED: "accent",
  CHECKED_IN: "good",
  IN_CONSULTATION: "good",
  NO_SHOW: "warn",
};

export default async function Visits() {
  const [{ t, lang, pick }, { actor, active }] = await Promise.all([i18n(), requirePatient()]);
  const visits = await withActor(actor, (q) => listAppointments(q, { patientId: active.id }));
  const open = visits.filter((v) => ["BOOKED", "CHECKED_IN", "IN_CONSULTATION"].includes(v.status));
  const past = visits.filter((v) => !open.includes(v)).reverse();
  const list = (items: Appointment[]) => (
    <ul className="rows">
      {items.map((v) => (
        <li key={v.id}>
          <Link href={`/patient/appointments/${v.id}`} className="group flex items-center gap-4">
            <span className="min-w-0 flex-1">
              <span className="num block font-semibold">
                {fmtDate(v.starts_at, lang)}, {fmtTime(v.starts_at, lang)}
              </span>
              <span className="text-ink2">{pick(v.name_en, v.name_ne)}</span>
            </span>
            <Badge tone={TONES[v.status]}>{t.visits.status[v.status as "BOOKED"]}</Badge>
            <span className="text-ink3 transition-transform group-hover:translate-x-1">
              <ChevronRight size={20} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <Page
      title={t.visits.title}
      lead={active.full_name}
      action={
        <ButtonLink href="/patient/book" variant="primary">
          {t.patient.tabs.book}
        </ButtonLink>
      }
    >
      {!visits.length && (
        <Card>
          <Empty title={t.visits.none}>{t.visits.noneLead}</Empty>
        </Card>
      )}
      {open.length > 0 && <Card title={t.visits.upcoming}>{list(open)}</Card>}
      {past.length > 0 && <Card title={t.visits.past}>{list(past)}</Card>}
    </Page>
  );
}
