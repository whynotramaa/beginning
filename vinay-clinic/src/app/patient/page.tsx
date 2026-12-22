import { ArrowRight, CircleAlert } from "runeicons-react";
import { schedule } from "@/lib/clinic/adherence";
import { listAppointments } from "@/lib/clinic/booking";
import { releasedFor } from "@/lib/clinic/encounters";
import { liveTokens } from "@/lib/clinic/queue";
import { withActor } from "@/lib/db";
import { fmtDate, fmtTime, today } from "@/lib/format";
import { i18n } from "@/lib/i18n";
import { requirePatient } from "@/lib/session";
import { Badge, ButtonLink, Card, Empty } from "@/ui/core";
import { Live } from "@/ui/interactive";
import { DoseList } from "./dose-list";
import { TokenCard } from "./token-card";

export default async function PatientHome() {
  const [{ t, lang, pick }, { actor, active }] = await Promise.all([i18n(), requirePatient()]);
  const [tokens, data] = await Promise.all([
    liveTokens(actor),
    withActor(actor, async (q) => ({
      visit: (await listAppointments(q, { patientId: active.id, from: new Date(), status: "BOOKED", limit: 1 }))[0],
      doses: await schedule(q, active.id),
      record: (await releasedFor(q, { patientId: active.id }))[0],
      followUp: (
        await q<{
          due_on: string;
          note: string;
        }>`select due_on, note from follow_ups where patient_id = ${active.id} and status = 'OPEN' order by due_on limit 1`
      )[0],
    })),
  ]);
  const hour = Number(
    new Intl.DateTimeFormat("en", { timeZone: "Asia/Kathmandu", hour: "numeric", hourCycle: "h23" }).format(new Date()),
  );
  const greeting = hour < 12 ? t.patient.morning : hour < 17 ? t.patient.afternoon : t.patient.evening;
  const token = tokens.find((x) => x.patientId === active.id);
  return (
    <div className="grid gap-4">
      <Live every={token ? 8000 : 60_000} />
      <h1 className="py-2 text-title">
        {greeting}, {active.full_name.split(" ")[0]}
      </h1>
      {token && <TokenCard token={token} t={t} lang={lang} />}
      <div className="grid gap-4 md:grid-cols-2">
        <Card title={t.patient.upcoming} action={data.visit && <Badge tone="accent">{t.visits.status.BOOKED}</Badge>}>
          {data.visit ? (
            <div className="grid gap-4">
              <div>
                <p className="num text-title font-semibold">{fmtTime(data.visit.starts_at, lang)}</p>
                <p className="text-ink2">
                  {fmtDate(data.visit.starts_at, lang)} · {pick(data.visit.name_en, data.visit.name_ne)}
                </p>
              </div>
              <div>
                <ButtonLink href={`/patient/appointments/${data.visit.id}`}>
                  {t.visits.intake}
                  <span className="nudge">
                    <ArrowRight size={18} />
                  </span>
                </ButtonLink>
              </div>
            </div>
          ) : (
            <Empty
              title={t.patient.noVisit}
              action={
                <ButtonLink href="/patient/book" variant={token ? "soft" : "primary"}>
                  {t.patient.tabs.book}
                </ButtonLink>
              }
            >
              {t.patient.noVisitLead}
            </Empty>
          )}
        </Card>
        <Card
          title={t.patient.today}
          action={
            <ButtonLink size="sm" variant="ghost" href="/patient/medicine">
              {t.patient.seeAll}
            </ButtonLink>
          }
        >
          <DoseList doses={data.doses} patientId={active.id} t={t} compact />
        </Card>
        {data.followUp && (
          <Card title={t.patient.followUp}>
            <p className="num text-title font-semibold">{fmtDate(data.followUp.due_on, lang)}</p>
            <p className="text-ink2">{data.followUp.note || t.patient.followUpLead}</p>
            {data.followUp.due_on < today() && (
              <p className="mt-2 flex gap-2 text-warn">
                <CircleAlert size={20} />
                {t.patient.followUpLead}
              </p>
            )}
          </Card>
        )}
        {data.record && (
          <Card title={t.patient.latest}>
            <p className="line-clamp-2">{data.record.content.assessment || data.record.content.explanation}</p>
            <p className="mb-4 text-ink2">{fmtDate(data.record.visit_date, lang)}</p>
            <ButtonLink href={`/patient/records/${data.record.encounter_id}`}>
              {t.records.prescription}
              <span className="nudge">
                <ArrowRight size={18} />
              </span>
            </ButtonLink>
          </Card>
        )}
      </div>
    </div>
  );
}
