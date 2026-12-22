import { notFound } from "next/navigation";
import { memberships } from "@/lib/clinic/memberships";
import { withActor } from "@/lib/db";
import { fmtDate, today } from "@/lib/format";
import { fill, i18n } from "@/lib/i18n";
import { requirePatient } from "@/lib/session";
import { Badge, Card, Empty, Page } from "@/ui/core";

export const metadata = { title: "Packages" };

export default async function Packages() {
  const [{ t, lang, pick }, { actor, active, features }] = await Promise.all([i18n(), requirePatient()]);
  if (!features.memberships) notFound();
  const items = await withActor(actor, (q) => memberships(q, active.id));
  return (
    <Page title={t.packages.title} lead={active.full_name}>
      {!items.length && (
        <Card>
          <Empty title={t.packages.none}>{t.packages.noneLead}</Empty>
        </Card>
      )}
      {items.map((m) => {
        const live = m.status === "ACTIVE" && m.ends_on > today();
        return (
          <Card
            key={m.id}
            title={pick(m.name_en, m.name_ne)}
            action={
              <Badge tone={live ? "good" : undefined}>
                {live ? `${t.packages.until} ${fmtDate(m.ends_on, lang)}` : t.packages.ended}
              </Badge>
            }
          >
            <ul className="rows">
              {m.benefits.map((b) => (
                <li key={b.id} className="flex justify-between gap-4">
                  <span>{pick(b.name_en, b.name_ne)}</span>
                  <span className="num font-semibold">
                    {b.uses === null ? t.packages.unlimited : fill(t.packages.left, { n: b.uses - b.used })}
                  </span>
                </li>
              ))}
            </ul>
            {m.terms_en && (
              <p className="mt-4 text-label text-ink2">
                {t.packages.terms}: {pick(m.terms_en, m.terms_ne)}
              </p>
            )}
          </Card>
        );
      })}
    </Page>
  );
}
