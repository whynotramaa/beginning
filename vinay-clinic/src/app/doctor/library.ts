"use server";

import { z } from "zod";
import { staffAction } from "@/lib/action";
import { FORMULATIONS } from "@/lib/clinic/chart";
import { withActor } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { optionalId } from "@/lib/fields";

const short = z.string().trim().max(200).default("");
const active = z.literal("on").optional().transform(Boolean);

const medicine = z.object({
  id: optionalId,
  active,
  name: short.pipe(z.string().min(2)),
  formulation: z.enum(FORMULATIONS),
  strength: short,
  manufacturer: short,
  unit: short,
  reorder_level: z.coerce.number().int().min(0).max(100_000).default(0),
});

export const saveMedicine = staffAction(async (actor, data) => {
  const m = medicine.parse(Object.fromEntries(data));
  try {
    await withActor(actor, (q) =>
      m.id
        ? q`update medicines set name = ${m.name}, formulation = ${m.formulation}, strength = ${m.strength}, manufacturer = ${m.manufacturer}, unit = ${m.unit}, reorder_level = ${m.reorder_level}, active = ${m.active} where id = ${m.id}`
        : q`insert into medicines (name, formulation, strength, manufacturer, unit, reorder_level) values (${m.name}, ${m.formulation}, ${m.strength}, ${m.manufacturer}, ${m.unit}, ${m.reorder_level})`,
    );
  } catch (e) {
    if ((e as { code?: string }).code === "23505")
      throw new AppError("DUPLICATE", "That medicine is already in the list.");
    throw e;
  }
});

const body = z.string().trim().max(2000).default("");
const template = z.object({
  id: optionalId,
  active,
  kind: z.enum(["pathya", "note", "follow_up"]),
  name: short.pipe(z.string().min(2)),
  body_en: body.pipe(z.string().min(2)),
  body_ne: body,
});

export const saveTemplate = staffAction(async (actor, data) => {
  const t = template.parse(Object.fromEntries(data));
  await withActor(actor, (q) =>
    t.id
      ? q`update templates set kind = ${t.kind}, name = ${t.name}, body_en = ${t.body_en}, body_ne = ${t.body_ne}, active = ${t.active} where id = ${t.id}`
      : q`insert into templates (kind, name, body_en, body_ne) values (${t.kind}, ${t.name}, ${t.body_en}, ${t.body_ne})`,
  );
});
