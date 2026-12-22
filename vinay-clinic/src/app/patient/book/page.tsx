import { notFound } from "next/navigation";
import { listAppointments } from "@/lib/clinic/booking";
import { policy } from "@/lib/clinic/settings";
import { withActor } from "@/lib/db";
import { npr } from "@/lib/format";
import { i18n } from "@/lib/i18n";
import { clinicInfo } from "@/lib/public";
import { requirePatient } from "@/lib/session";
import { Avatar, Empty, Page } from "@/ui/core";
import { Booking } from "./booking";

export const metadata = { title: "Book a visit" };

export default async function Book({
  searchParams,
}: {
  searchParams: Promise<{ service?: string; move?: string; slot?: string }>;
}) {
  const [{ t, lang, pick }, { actor, people, active }, { services }, query] = await Promise.all([
    i18n(),
    requirePatient(),
    clinicInfo(),
    searchParams,
  ]);
  const { days, visit } = await withActor(actor, async (q) => ({
    days: (await policy(q)).horizonDays,
    visit: query.move ? (await listAppointments(q, { status: "BOOKED" })).find((a) => a.id === query.move) : undefined,
  }));
  if (query.move && !visit) notFound();
  if (!services.length) return <Empty title={t.services.none} />;
  return (
    <Page title={visit ? t.book.move : t.book.title}>
      <Booking
        key={active.id}
        text={t.book}
        lang={lang}
        days={days}
        visit={visit?.id}
        initialSlot={query.slot}
        patient={visit?.patient_id ?? active.id}
        service={visit?.service_id ?? services.find((s) => s.id === query.service)?.id ?? services[0]!.id}
        people={people.map((p) => ({
          id: p.id,
          name: p.full_name,
          detail: t.person[p.relation as "self"],
          art: <Avatar seed={p.id} size={40} />,
        }))}
        services={services.map((s) => ({
          id: s.id,
          name: pick(s.name_en, s.name_ne),
          detail: `${s.duration_minutes} ${t.services.minutes} · ${s.price_paisa ? npr(s.price_paisa) : t.services.free}`,
        }))}
      />
    </Page>
  );
}
