import { notFound } from "next/navigation";
import { plans, sessions } from "@/lib/clinic/panchakarma";
import { withActor } from "@/lib/db";
import { addDays, at, fmtDate, fmtDateTime, npr, today } from "@/lib/format";
import { fill, i18n } from "@/lib/i18n";
import { requirePatient } from "@/lib/session";
import { Card, Empty, Page } from "@/ui/core";

export const metadata = { title: "Therapy" };

export default async function Therapy() {
  const [{ t, lang, pick }, { actor, active, features }] = await Promise.all([i18n(), requirePatient()]);
  if (!features.panchakarma) notFound();
  const data = await withActor(actor, async (q) => ({
    plans: await plans(q, active.id),
    next: await sessions(q, { patientId: active.id, from: new Date(), to: at(addDays(today(), 180), "00:00") }),
  }));
  return (
    <Page title={t.therapy.title} lead={active.full_name}>
      {!data.plans.length && (
        <Card>
          <Empty title={t.therapy.none}>{t.therapy.noneLead}</Empty>
        </Card>
      )}
      {data.plans.map((p) => {
        const next = data.next.filter((s) => s.plan_id === p.id && s.status === "SCHEDULED");
        const prepare = pick(p.preparation_en, p.preparation_ne);
        return (
          <Card key={p.id} title={p.therapy}>
            <p className="mb-2">{fill(t.therapy.progress, { a: p.completed, b: p.sessions })}</p>
            <div className="flex gap-1.5" aria-hidden>
              {Array.from({ length: p.sessions }, (_, i) => (
                <span key={i} className={`h-2 flex-1 rounded-full ${i < p.completed ? "bg-accent" : "bg-s3"}`} />
              ))}
            </div>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <h3 className="text-label text-ink3">{t.therapy.next}</h3>
                {next.length ? (
                  next.map((s) => (
                    <p key={s.id} className="num font-semibold">
                      {fmtDateTime(s.starts_at, lang)}
                    </p>
                  ))
                ) : (
                  <p className="text-ink2">{t.therapy.noNext}</p>
                )}
              </div>
              <div>
                <h3 className="text-label text-ink3">{t.therapy.until}</h3>
                <p>{fmtDate(p.valid_until, lang)}</p>
                <h3 className="mt-3 text-label text-ink3">{t.bills.due}</h3>
                <p className="num">{npr(p.total_paisa - p.paid_paisa)}</p>
              </div>
            </div>
            {prepare && (
              <div className="mt-5 border-t border-line pt-5">
                <h3 className="text-heading">{t.therapy.prepare}</h3>
                <p className="mt-1 whitespace-pre-line text-ink2">{prepare}</p>
              </div>
            )}
          </Card>
        );
      })}
    </Page>
  );
}
