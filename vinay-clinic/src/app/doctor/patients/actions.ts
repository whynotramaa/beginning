"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { staffAction, text } from "@/lib/action";
import { audit } from "@/lib/clinic/common";
import { setDocumentStatus } from "@/lib/clinic/documents";
import { createClaim, patientSchema, registerWalkIn, updatePatient } from "@/lib/clinic/patients";
import { checkIn } from "@/lib/clinic/queue";
import { withActor } from "@/lib/db";

const id = z.uuid();

export const walkIn = staffAction(async (actor, data) => {
  const patientId = await registerWalkIn(
    actor,
    patientSchema.parse(Object.fromEntries(data)),
    data.get("confirmed") === "on",
  );
  if (data.get("token") !== "on") redirect(`/doctor/patients/${patientId}`);
  await checkIn(actor, { patientId });
  redirect("/doctor/queue");
});

export const editPatient = staffAction(async (actor, data) =>
  updatePatient(actor, id.parse(data.get("id")), patientSchema.parse(Object.fromEntries(data))),
);

const note = z.string().trim().max(4000).default("");
const history = z
  .object({
    id,
    allergy_status: z.enum(["unassessed", "none", "known"]),
    allergies: note,
    conditions: note,
    surgeries: note,
    medicines: note,
    family: note,
    lifestyle: note,
  })
  .refine((h) => h.allergy_status !== "known" || h.allergies, {
    path: ["allergies"],
    message: "write which allergies are known",
  });

export const saveHistory = staffAction(async (actor, data) => {
  const h = history.parse(Object.fromEntries(data));
  await withActor(actor, async (q) => {
    await q`insert into patient_history (patient_id, allergy_status, allergies, conditions, surgeries, medicines, family, lifestyle)
      values (${h.id}, ${h.allergy_status}, ${h.allergies}, ${h.conditions}, ${h.surgeries}, ${h.medicines}, ${h.family}, ${h.lifestyle})
      on conflict (patient_id) do update set allergy_status = excluded.allergy_status, allergies = excluded.allergies, conditions = excluded.conditions,
        surgeries = excluded.surgeries, medicines = excluded.medicines, family = excluded.family, lifestyle = excluded.lifestyle, updated_at = now()`;
    await audit(q, actor, "patient.history", "patient", h.id);
  });
});

export const claimCode = staffAction(async (actor, data) => createClaim(actor, id.parse(data.get("id"))));

export const reviewDocument = staffAction(async (actor, data) =>
  setDocumentStatus(actor, id.parse(data.get("id")), text(data, "status") === "ACCEPTED" ? "ACCEPTED" : "WITHDRAWN"),
);
