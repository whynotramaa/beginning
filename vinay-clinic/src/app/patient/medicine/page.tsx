import { Info } from "runeicons-react";
import { doseHistory, schedule } from "@/lib/clinic/adherence";
import { withActor } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { i18n } from "@/lib/i18n";
import { requirePatient } from "@/lib/session";
import { Alert, Card, Page } from "@/ui/core";
import { DoseList } from "../dose-list";

export const metadata = { title: "Medicine" };

export default async function Medicine() {
  const [{ t, lang }, { actor, active }] = await Promise.all([i18n(), requirePatient()]);
  const { doses, history } = await withActor(actor, async (q) => ({
    doses: await schedule(q, active.id),
    history: await doseHistory(q, active.id),
  }));
  return (
    <Page title={t.records.schedule} lead={active.full_name}>
      <Card>
        <DoseList doses={doses} patientId={active.id} t={t} />
      </Card>
      {doses.length > 0 && <Alert tone="warn" icon={<Info size={20} />} title={t.medicine.warn} />}
      {history.length > 0 && (
        <Card title={t.records.history}>
          <ul className="rows">
            {history.map((h) => (
              <li key={h.day} className="flex justify-between gap-4">
                <span>{fmtDate(h.day, lang)}</span>
                <span className="num">
                  {h.taken} {t.records.taken}
                  {h.missed > 0 && (
                    <span className="text-live">
                      {" "}
                      · {h.missed} {t.records.missed}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Page>
  );
}
