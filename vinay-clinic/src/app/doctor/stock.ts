"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { staffAction, text } from "@/lib/action";
import { createPlan, scheduleSession, updateSession } from "@/lib/clinic/panchakarma";
import { ADJUSTMENTS, addBatch, adjustStock, cancelDispensing, dispense } from "@/lib/clinic/pharmacy";
import { withActor } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { optionalId, rupees } from "@/lib/fields";
import { at } from "@/lib/format";

const id = z.uuid();
const day = z.iso.date();
const words = z.string().trim().max(1000).default("");

const batch = z.object({
  medicine: id,
  batch_no: words.pipe(z.string().min(1)),
  expires_on: day,
  purchased_on: day,
  cost: rupees,
  price: rupees,
  location: words,
  quantity: z.coerce.number().int().min(1).max(100_000),
});
export const receiveStock = staffAction(async (actor, data) => {
  const b = batch.parse(Object.fromEntries(data));
  await addBatch(actor, {
    medicineId: b.medicine,
    batchNo: b.batch_no,
    expiresOn: b.expires_on,
    purchasedOn: b.purchased_on,
    cost: b.cost,
    price: b.price,
    location: b.location,
    quantity: b.quantity,
  });
});

export const changeStock = staffAction(async (actor, data) => {
  const kind = z.enum(ADJUSTMENTS).parse(data.get("kind"));
  const amount = z.coerce.number().int().parse(data.get("amount"));
  await adjustStock(
    actor,
    id.parse(data.get("id")),
    kind,
    ["EXPIRED", "DAMAGED"].includes(kind) ? -Math.abs(amount) : amount,
    text(data, "note"),
  );
});

export const giveMedicine = staffAction(async (actor, data) => {
  const picks = data
    .getAll("batch")
    .map((b, item) => ({ batchId: String(b), quantity: Number(data.getAll("quantity")[item]), item }))
    .filter((p) => p.batchId);
  z.array(z.object({ batchId: id, quantity: z.number().int().min(1).max(10_000) })).parse(picks);
  redirect(`/doctor/billing/${await dispense(actor, id.parse(data.get("id")), picks, text(data, "substitution"))}`);
});

export const skipMedicine = staffAction(async (actor, data) => cancelDispensing(actor, id.parse(data.get("id"))));

const therapy = z.object({
  id: optionalId,
  name: words.pipe(z.string().min(2)),
  description: words,
  preparation_en: words,
  preparation_ne: words,
  requirements: words,
  duration: z.coerce.number().int().min(10).max(480),
  price: rupees,
});
export const saveTherapy = staffAction(async (actor, data) => {
  const t = therapy.parse(Object.fromEntries(data));
  await withActor(actor, (q) =>
    t.id
      ? q`update therapies set name = ${t.name}, description = ${t.description}, preparation_en = ${t.preparation_en}, preparation_ne = ${t.preparation_ne}, requirements = ${t.requirements}, duration_minutes = ${t.duration}, price_paisa = ${t.price}, active = ${data.get("active") === "on"} where id = ${t.id}`
      : q`insert into therapies (name, description, preparation_en, preparation_ne, requirements, duration_minutes, price_paisa) values (${t.name}, ${t.description}, ${t.preparation_en}, ${t.preparation_ne}, ${t.requirements}, ${t.duration}, ${t.price})`,
  );
});

export const addResource = staffAction(async (actor, data) => {
  const name = z.string().min(1).max(100).parse(text(data, "name")),
    kind = z.enum(["room", "therapist"]).parse(data.get("kind"));
  await withActor(
    actor,
    (q) =>
      q`insert into therapy_resources (kind, name) values (${kind}, ${name}) on conflict (kind, name) do update set active = true`,
  );
});

export const saveResource = staffAction(async (actor, data) => {
  const resource = id.parse(data.get("id"));
  await withActor(actor, async (q) => {
    await q`update therapy_resources set active = ${data.get("active") === "on"} where id = ${resource}`;
    await q`delete from therapist_therapies where therapist_id = ${resource}`;
    for (const t of data.getAll("therapy"))
      await q`insert into therapist_therapies (therapist_id, therapy_id) values (${resource}, ${id.parse(t)})`;
  });
});

export const blockResource = staffAction(async (actor, data) => {
  const from = at(day.parse(data.get("day")), text(data, "from")),
    to = at(day.parse(data.get("day")), text(data, "to"));
  if (!(to > from)) throw new AppError("INVALID", "The end must be after the start.");
  await withActor(
    actor,
    (q) =>
      q`insert into resource_blocks (resource_id, starts_at, ends_at, reason) values (${id.parse(data.get("id"))}, ${from}, ${to}, ${text(data, "reason").slice(0, 200)})`,
  );
});

export const startPlan = staffAction(async (actor, data) => {
  await createPlan(actor, {
    patientId: id.parse(data.get("patient")),
    therapyId: id.parse(data.get("therapy")),
    sessions: z.coerce.number().int().min(1).max(60).parse(data.get("sessions")),
    validUntil: day.parse(data.get("valid_until")),
    price: rupees.parse(data.get("price")),
  });
  redirect("/doctor/panchakarma");
});

export const planSession = staffAction(async (actor, data) =>
  scheduleSession(actor, {
    planId: id.parse(data.get("plan")),
    roomId: id.parse(data.get("room")),
    therapistId: id.parse(data.get("therapist")),
    day: day.parse(data.get("day")),
    time: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .parse(data.get("time")),
  }),
);

export const changeSession = staffAction(async (actor, data) =>
  updateSession(
    actor,
    id.parse(data.get("id")),
    z.enum(["prepared", "COMPLETED", "CANCELLED"]).parse(data.get("to")),
    text(data, "note").slice(0, 500),
  ),
);
