import { withActor, type Actor, type Q } from "../db";
import { AppError } from "../errors";
import { addDays, today } from "../format";
import type { Item } from "./chart";
import { releasedFor } from "./encounters";

export type Slot = (typeof SLOTS)[number];
export const SLOTS = ["morning", "noon", "evening", "night", "other"] as const;
export type Dose = {
  encounterId: string;
  revision: number;
  item: number;
  slot: Slot;
  medicine: Item;
  taken: boolean | null;
};

export async function schedule(q: Q, patientId: string, day = today()): Promise<Dose[]> {
  const records = await releasedFor(q, { patientId });
  const logged = await q<{ encounter_id: string; revision: number; item: number; slot: Slot; taken: boolean }>`
    select * from medication_adherence where patient_id = ${patientId} and day = ${day}`;
  return records.flatMap((r) =>
    r.content.items.flatMap((medicine, item) => {
      const start = today(r.visit_date);
      if (!medicine.days || day < start || day >= addDays(start, medicine.days)) return [];
      const slots: Slot[] = medicine.times.length ? medicine.times : ["other"];
      return slots.map((slot) => ({
        encounterId: r.encounter_id,
        revision: r.revision,
        item,
        slot,
        medicine,
        taken:
          logged.find(
            (l) => l.encounter_id === r.encounter_id && l.revision === r.revision && l.item === item && l.slot === slot,
          )?.taken ?? null,
      }));
    }),
  );
}

export const recordDose = (
  actor: Actor,
  patientId: string,
  d: { encounterId: string; revision: number; item: number; slot: Slot; taken: boolean },
) =>
  withActor(actor, async (q) => {
    const due = await schedule(q, patientId);
    if (
      !due.some(
        (x) => x.encounterId === d.encounterId && x.revision === d.revision && x.item === d.item && x.slot === d.slot,
      )
    ) {
      throw new AppError("NOT_FOUND", "That medicine is not on today's list.");
    }
    await q`insert into medication_adherence (encounter_id, revision, item, day, slot, patient_id, taken, recorded_by)
      values (${d.encounterId}, ${d.revision}, ${d.item}, ${today()}, ${d.slot}, ${patientId}, ${d.taken}, ${actor.userId})
      on conflict (encounter_id, revision, item, day, slot) do update set taken = excluded.taken, recorded_by = excluded.recorded_by, recorded_at = now()`;
  });

export const doseHistory = (q: Q, patientId: string) => q<{ day: string; taken: number; missed: number }>`select day,
  count(*) filter (where taken)::int taken, count(*) filter (where not taken)::int missed
  from medication_adherence where patient_id = ${patientId} and day > ${addDays(today(), -14)} group by day order by day desc`;
