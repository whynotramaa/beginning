import Link from "next/link";
import { ChevronRight } from "runeicons-react";
import { releasedFor } from "@/lib/clinic/encounters";
import { withActor } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { i18n } from "@/lib/i18n";
import { requirePatient } from "@/lib/session";
import { Badge, ButtonLink, Card, Empty, Page } from "@/ui/core";

export const metadata = { title: "Records" };

export default async function Records() {
  const [{ t, lang }, { actor, active }] = await Promise.all([i18n(), requirePatient()]);
  const records = await withActor(actor, (q) => releasedFor(q, { patientId: active.id }));
  return (
    <Page
      title={t.records.title}
      lead={active.full_name}
      action={<ButtonLink href="/patient/medicine">{t.records.schedule}</ButtonLink>}
    >
      {!records.length ? (
        <Card>
          <Empty title={t.records.none}>{t.records.noneLead}</Empty>
        </Card>
      ) : (
        <ol className="relative grid gap-4 border-l border-line pl-6">
          {records.map((r, i) => (
            <li key={r.encounter_id} className="rise relative" style={{ "--i": i } as React.CSSProperties}>
              <span
                className="absolute -left-[31px] top-7 size-3 rounded-full border-2 border-canvas bg-accent"
                aria-hidden
              />
              <Link href={`/patient/records/${r.encounter_id}`} className="card lift flex items-center gap-4">
                <span className="min-w-0 flex-1">
                  <span className="num block text-heading font-semibold">{fmtDate(r.visit_date, lang)}</span>
                  <span className="line-clamp-2 text-ink2">{r.content.assessment || r.content.symptoms}</span>
                  {r.content.items.length > 0 && (
                    <span className="mt-1 block text-label text-ink3">
                      {t.records.medicines}: {r.content.items.map((x) => x.name).join(", ")}
                    </span>
                  )}
                </span>
                {r.revision > 1 && <Badge tone="warn">{t.records.corrected}</Badge>}
                <span className="text-ink3">
                  <ChevronRight size={20} />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Page>
  );
}
