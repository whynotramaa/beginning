import { withActor, type Actor, type Q } from "../db";
import { AppError } from "../errors";
import { today } from "../format";
import { chartSchema, finalizeProblems, toReleased, type Chart, type Released } from "./chart";
import { assertDoctor, audit, guardianIds, notify } from "./common";
import { flags } from "./features";
import { requestDispensing } from "./pharmacy";
import { move } from "./queue";

export type Encounter = {
  id: string;
  patient_id: string;
  queue_entry_id: string | null;
  status: "DRAFT" | "FINALIZED";
  revision: number;
  version: number;
  chart: Chart;
  private_notes: string;
  amendment_reason: string;
  created_at: Date;
  updated_at: Date;
};
export type ReleasedRecord = {
  encounter_id: string;
  revision: number;
  patient_id: string;
  visit_date: Date;
  doctor_name: string;
  content: Released;
  amendment_reason: string;
  released_at: Date;
  full_name: string;
  code: number;
  dob: string | null;
  sex: string;
};

async function load(q: Q, id: string) {
  const [e] = await q<Encounter>`select * from encounters where id = ${id} for update`;
  if (!e) throw new AppError("NOT_FOUND", "We could not find that consultation.");
  return e;
}

export const saveDraft = (actor: Actor, id: string, version: number, chart: unknown, privateNotes: string) =>
  withActor(actor, async (q) => {
    assertDoctor(actor);
    const e = await load(q, id);
    if (e.status !== "DRAFT")
      throw new AppError("INVALID_STATE", "This consultation is finalized. Start an amendment to change it.");
    if (e.version !== version)
      throw new AppError("CONFLICT", "This consultation was changed in another window. Reload before editing.");
    await q`update encounters set chart = ${chartSchema.parse(chart)}, private_notes = ${privateNotes.slice(0, 10_000)},
      version = version + 1, updated_at = now() where id = ${id}`;
    return version + 1;
  });

export const finalize = (actor: Actor, id: string, version: number) =>
  withActor(actor, async (q) => {
    assertDoctor(actor);
    const e = await load(q, id);
    if (e.status !== "DRAFT") throw new AppError("INVALID_STATE", "This consultation is already finalized.");
    if (e.version !== version)
      throw new AppError("CONFLICT", "This consultation was changed in another window. Reload before finalizing.");
    const chart = chartSchema.parse(e.chart);
    const problems = finalizeProblems(chart);
    if (chart.follow_up.due_on && chart.follow_up.due_on < today()) problems.push("The follow-up date is in the past.");
    if (problems.length) throw new AppError("INCOMPLETE", problems.join(" "));
    const revision = e.revision + 1;
    await q`insert into encounter_revisions (encounter_id, revision, chart, private_notes, amendment_reason, finalized_by)
    values (${id}, ${revision}, ${chart}, ${e.private_notes}, ${e.amendment_reason}, ${actor.userId})`;
    await q`update encounters set status = 'FINALIZED', revision = ${revision}, version = version + 1, updated_at = now() where id = ${id}`;
    if (e.queue_entry_id) {
      const [entry] = await q<{ status: string }>`select status from queue_entries where id = ${e.queue_entry_id}`;
      if (entry?.status === "IN_CONSULTATION") await move(q, actor, e.queue_entry_id, "complete");
    }
    if ((await flags(q)).pharmacy) await requestDispensing(q, id, revision, e.patient_id, chart.items);
    await audit(q, actor, "encounter.finalize", "encounter", `${id}#${revision}`);
  });

export const release = (actor: Actor, id: string) =>
  withActor(actor, async (q) => {
    assertDoctor(actor);
    const e = await load(q, id);
    if (e.status !== "FINALIZED") throw new AppError("INVALID_STATE", "Finalize the consultation before sharing it.");
    const [rev] = await q<{
      chart: Chart;
      amendment_reason: string;
    }>`select * from encounter_revisions where encounter_id = ${id} and revision = ${e.revision}`;
    const content = toReleased(chartSchema.parse(rev!.chart));
    const added =
      await q`insert into released_records (encounter_id, revision, patient_id, visit_date, doctor_name, content, amendment_reason)
    select ${id}, ${e.revision}, ${e.patient_id}, ${e.created_at}, u.name, ${content}, ${rev!.amendment_reason}
    from "user" u where u.id = ${actor.userId} on conflict do nothing returning revision`;
    if (!added.length) throw new AppError("INVALID_STATE", "This version was already shared with the patient.");
    if (content.follow_up.due_on) {
      await q`insert into follow_ups (encounter_id, patient_id, due_on, note, urgent)
      values (${id}, ${e.patient_id}, ${content.follow_up.due_on}, ${content.follow_up.note}, ${content.follow_up.urgent})
      on conflict (encounter_id) do update set due_on = excluded.due_on, note = excluded.note, urgent = excluded.urgent, status = 'OPEN'`;
    } else {
      await q`update follow_ups set status = 'CANCELLED' where encounter_id = ${id} and status = 'OPEN'`;
    }
    await notify(
      q,
      await guardianIds(q, e.patient_id),
      "released",
      {},
      `/patient/records/${id}`,
      `released:${id}:${e.revision}`,
    );
    await audit(q, actor, "encounter.release", "encounter", `${id}#${e.revision}`);
  });

export const amend = (actor: Actor, id: string, reason: string) =>
  withActor(actor, async (q) => {
    assertDoctor(actor);
    if (reason.trim().length < 5) throw new AppError("INVALID", "Give a short reason for the amendment.");
    const e = await load(q, id);
    if (e.status !== "FINALIZED") throw new AppError("INVALID_STATE", "This consultation is already open for editing.");
    await q`update encounters set status = 'DRAFT', amendment_reason = ${reason.trim().slice(0, 500)}, version = version + 1, updated_at = now() where id = ${id}`;
    await audit(q, actor, "encounter.amend", "encounter", id);
  });

export const releasedFor = (q: Q, f: { patientId?: string; encounterId?: string }) => q<ReleasedRecord>`
  select distinct on (r.visit_date, r.encounter_id) r.*, p.full_name, p.code, p.dob, p.sex
  from released_records r join patients p on p.id = r.patient_id
  where (${f.patientId ?? null}::uuid is null or r.patient_id = ${f.patientId ?? null}::uuid)
    and (${f.encounterId ?? null}::uuid is null or r.encounter_id = ${f.encounterId ?? null}::uuid)
  order by r.visit_date desc, r.encounter_id, r.revision desc`;
