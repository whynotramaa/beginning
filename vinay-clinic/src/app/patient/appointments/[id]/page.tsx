import { notFound } from "next/navigation";
import { Check } from "runeicons-react";
import { z } from "zod";
import { listAppointments } from "@/lib/clinic/booking";
import { policy } from "@/lib/clinic/settings";
import { withActor } from "@/lib/db";
import { fmtDate, fmtDateTime, fmtTime } from "@/lib/format";
import { fill, i18n } from "@/lib/i18n";
import { requirePatient } from "@/lib/session";
import { Badge, ButtonLink, Card, Facts, Page } from "@/ui/core";
import { ActionForm, Area, Field, Hidden, HoldSubmit, Submit } from "@/ui/form";
import { Burst } from "@/ui/interactive";
import { cancelVisit, saveIntake } from "../../actions";

export const metadata = { title: "Visit" };

type Intake = Record<
  "complaint" | "symptoms" | "duration" | "conditions" | "allergies" | "medicines" | "notes",
  string
>;

export default async function Visit({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ booked?: string }>;
}) {
  const [{ t, lang, pick }, { actor }, { id }, { booked }] = await Promise.all([
    i18n(),
    requirePatient(),
    params,
    searchParams,
  ]);
  if (!z.uuid().safeParse(id).success) notFound();
  const { visit, intake, hours } = await withActor(actor, async (q) => ({
    visit: (await listAppointments(q, {})).find((a) => a.id === id),
    intake: (await q<Intake>`select * from intakes where appointment_id = ${id}`)[0],
    hours: (await policy(q)).cancelHours,
  }));
  if (!visit) notFound();
  const limit = new Date(visit.starts_at.getTime() - hours * 3_600_000);
  const changeable = visit.status === "BOOKED" && limit > new Date();
  return (
    <Page
      title={
        booked && visit.status === "BOOKED" ? (
          <span className="flex items-center gap-3">
            <span className="relative grid size-10 place-items-center rounded-full bg-accent text-on-accent">
              <Check size={22} />
              <Burst />
            </span>
            {t.book.done}
          </span>
        ) : (
          pick(visit.name_en, visit.name_ne)
        )
      }
    >
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="num text-title font-semibold">{fmtTime(visit.starts_at, lang)}</p>
            <p className="text-heading text-ink2">{fmtDate(visit.starts_at, lang)}</p>
          </div>
          <Badge tone={visit.status === "BOOKED" ? "accent" : undefined}>
            {t.visits.status[visit.status as "BOOKED"]}
          </Badge>
        </div>
        <div className="mt-5 border-t border-line pt-5">
          <Facts
            items={[
              [t.records.patient, visit.patient_name],
              [t.book.service, pick(visit.name_en, visit.name_ne)],
              [
                t.book.reference,
                <span key="r" className="num">
                  {visit.reference}
                </span>,
              ],
              ...(visit.reason ? [[t.book.reason, visit.reason] as [string, string]] : []),
            ]}
          />
        </div>
        {visit.status === "BOOKED" && (
          <p className="mt-5 text-ink2">
            {changeable ? fill(t.visits.limit, { t: fmtDateTime(limit, lang) }) : t.visits.late}
          </p>
        )}
        {changeable && (
          <div className="mt-4 flex flex-wrap gap-2">
            <ButtonLink href={`/patient/book?move=${id}`}>{t.visits.move}</ButtonLink>
            <ActionForm action={cancelVisit}>
              <Hidden visit={id} />
              <HoldSubmit hint={t.visits.hold}>{t.visits.holdHint}</HoldSubmit>
            </ActionForm>
          </div>
        )}
      </Card>
      {["BOOKED", "CHECKED_IN"].includes(visit.status) && (
        <Card title={t.intake.title}>
          <p className="-mt-2 mb-5 text-ink2">{t.intake.lead}</p>
          <ActionForm action={saveIntake} className="grid gap-5 sm:grid-cols-2">
            <Hidden visit={id} />
            <Area
              label={t.intake.complaint}
              name="complaint"
              maxLength={2000}
              defaultValue={intake?.complaint || visit.reason}
            />
            <Area
              wide={false}
              label={t.intake.symptoms}
              name="symptoms"
              maxLength={2000}
              defaultValue={intake?.symptoms}
            />
            <Field label={t.intake.duration} name="duration" maxLength={200} defaultValue={intake?.duration} />
            {(["conditions", "allergies", "medicines", "notes"] as const).map((k) => (
              <Area key={k} wide={false} label={t.intake[k]} name={k} maxLength={2000} defaultValue={intake?.[k]} />
            ))}
            <div className="sm:col-span-full">
              <Submit>{t.intake.save}</Submit>
            </div>
          </ActionForm>
        </Card>
      )}
    </Page>
  );
}
