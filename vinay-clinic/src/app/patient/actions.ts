"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { patientAction, text } from "@/lib/action";
import { SLOTS, recordDose } from "@/lib/clinic/adherence";
import { book, cancel, reschedule } from "@/lib/clinic/booking";
import { limit } from "@/lib/clinic/common";
import { setDocumentStatus } from "@/lib/clinic/documents";
import { flags } from "@/lib/clinic/features";
import { sendMessage } from "@/lib/clinic/messages";
import {
  RELATIONS,
  createOwnProfile,
  patientSchema,
  redeemClaim,
  revokeLink,
  updatePatient,
} from "@/lib/clinic/patients";
import { requestUrgent } from "@/lib/clinic/queue";
import { withActor } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/lib/session";

const id = z.uuid();
const instant = z.iso.datetime().transform((s) => new Date(s));

function requireConsent(data: FormData) {
  if (data.get("consent") !== "on") throw new AppError("CONSENT", "Please tick the consent box to continue.");
}

export const createSelf = patientAction(async (actor, data) => {
  requireConsent(data);
  await createOwnProfile(actor, patientSchema.parse(Object.fromEntries(data)), "self");
  redirect("/patient");
});

export const addFamily = patientAction(async (actor, data) => {
  requireConsent(data);
  await createOwnProfile(
    actor,
    patientSchema.parse(Object.fromEntries(data)),
    z.enum(RELATIONS).parse(data.get("relation")),
  );
});

export const editPerson = patientAction(async (actor, data) =>
  updatePatient(actor, id.parse(data.get("id")), patientSchema.parse(Object.fromEntries(data))),
);

export const claimRecord = patientAction(async (actor, data) => {
  await limit(`claim:${actor.userId}`, 8, 3600);
  await redeemClaim(
    actor,
    z.string().min(8).max(20).parse(text(data, "code")),
    z.enum(["self", ...RELATIONS]).parse(data.get("relation")),
  );
  if (data.get("next")) redirect("/patient");
});

export const removeFamily = patientAction(async (actor, data) => revokeLink(actor, id.parse(data.get("id"))));

export const bookVisit = patientAction(async (actor, data) => {
  await limit(`book:${actor.userId}`, 20, 3600);
  const visit = await book(actor, {
    patientId: id.parse(data.get("patient")),
    serviceId: id.parse(data.get("service")),
    startsAt: instant.parse(data.get("slot")),
    reason: text(data, "reason").slice(0, 500),
    requestKey: id.parse(data.get("request_key")),
  });
  redirect(`/patient/appointments/${visit}?booked=1`);
});

export const moveVisit = patientAction(async (actor, data) => {
  const visit = id.parse(data.get("visit"));
  await reschedule(actor, visit, instant.parse(data.get("slot")));
  redirect(`/patient/appointments/${visit}?booked=1`);
});

export const cancelVisit = patientAction(async (actor, data) => cancel(actor, id.parse(data.get("visit"))));

const words = z.string().trim().max(2000).default("");
const intake = z.object({
  complaint: words,
  symptoms: words,
  duration: words,
  conditions: words,
  allergies: words,
  medicines: words,
  notes: words,
});

export const saveIntake = patientAction(async (actor, data) => {
  const visit = id.parse(data.get("visit")),
    i = intake.parse(Object.fromEntries(data));
  const saved = await withActor(
    actor,
    (
      q,
    ) => q`insert into intakes (appointment_id, patient_id, complaint, symptoms, duration, conditions, allergies, medicines, notes)
    select a.id, a.patient_id, ${i.complaint}, ${i.symptoms}, ${i.duration}, ${i.conditions}, ${i.allergies}, ${i.medicines}, ${i.notes}
    from appointments a where a.id = ${visit} and a.status in ('BOOKED', 'CHECKED_IN')
    on conflict (appointment_id) do update set complaint = excluded.complaint, symptoms = excluded.symptoms, duration = excluded.duration,
      conditions = excluded.conditions, allergies = excluded.allergies, medicines = excluded.medicines, notes = excluded.notes, updated_at = now()
    returning appointment_id`,
  );
  if (!saved.length) throw new AppError("INVALID_STATE", "This visit has already started.");
});

export const askPriority = patientAction(async (actor, data) => {
  await limit(`urgent:${actor.userId}`, 5, 3600);
  await requestUrgent(actor, id.parse(data.get("entry")), z.string().min(3).max(1000).parse(text(data, "reason")));
});

export const ask = patientAction(async (actor, data) => {
  if (!(await withActor(actor, flags)).messaging)
    throw new AppError("DISABLED", "Messages are switched off right now.");
  await limit(`message:${actor.userId}`, 20, 600);
  await sendMessage(actor, id.parse(data.get("patient")), z.string().min(1).max(2000).parse(text(data, "body")));
});

const dose = z.object({
  patient: id,
  encounter: id,
  revision: z.coerce.number().int(),
  item: z.coerce.number().int(),
  slot: z.enum(SLOTS),
  taken: z.enum(["true", "false"]),
});

export const markDose = patientAction(async (actor, data) => {
  const d = dose.parse(Object.fromEntries(data));
  await recordDose(actor, d.patient, {
    encounterId: d.encounter,
    revision: d.revision,
    item: d.item,
    slot: d.slot,
    taken: d.taken === "true",
  });
});

export const withdrawDocument = patientAction(async (actor, data) =>
  setDocumentStatus(actor, id.parse(data.get("id")), "WITHDRAWN"),
);

export async function readNotices() {
  const { user } = await requireUser();
  await withActor(
    { userId: user.id },
    (q) => q`update notifications set read_at = now() where user_id = ${user.id} and read_at is null`,
  );
  refresh();
}
