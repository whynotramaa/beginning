import { Moon, Sun, Sunrise, Sunset, Clock } from "runeicons-react";
import { SLOTS, type Dose } from "@/lib/clinic/adherence";
import type { Messages } from "@/messages/en";
import { Empty } from "@/ui/core";
import { doseText, mealText } from "@/ui/medicine";
import { DoseCheck } from "./dose-check";

const ICONS = { morning: Sunrise, noon: Sun, evening: Sunset, night: Moon, other: Clock };

export function DoseList({
  doses,
  patientId,
  t,
  compact,
}: {
  doses: Dose[];
  patientId: string;
  t: Messages;
  compact?: boolean;
}) {
  if (!doses.length) return <Empty title={t.medicine.none}>{t.medicine.noneLead}</Empty>;
  const left = doses.filter((d) => d.taken === null).length;
  return (
    <div className="grid gap-5">
      {left === 0 && <p className="text-heading font-head font-semibold text-good">{t.patient.allDone}</p>}
      {SLOTS.map((slot) => {
        const due = doses.filter((d) => d.slot === slot);
        const Icon = ICONS[slot];
        return (
          due.length > 0 && (
            <section key={slot}>
              <h3 className="mb-2 flex items-center gap-2 text-ink2">
                <Icon size={20} />
                {t.medicine[slot]}
              </h3>
              <ul className="rows">
                {due.map((d) => (
                  <li key={`${d.encounterId}${d.item}`} className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {d.medicine.name} <span className="font-normal text-ink2">{d.medicine.strength}</span>
                      </p>
                      <p className="text-ink2">
                        {[doseText(d.medicine), mealText(d.medicine, t.medicine), d.medicine.exact_time]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      {!compact && d.medicine.anupana && (
                        <p className="text-ink2">
                          {t.medicine.anupana}: {d.medicine.anupana}
                        </p>
                      )}
                      {!compact && d.medicine.instructions && <p>{d.medicine.instructions}</p>}
                    </div>
                    <DoseCheck
                      dose={{ patient: patientId, encounter: d.encounterId, revision: d.revision, item: d.item, slot }}
                      taken={d.taken}
                      text={t.medicine}
                      missable={!compact}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )
        );
      })}
    </div>
  );
}
