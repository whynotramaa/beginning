"use server";

import { z } from "zod";
import { staffAction, text } from "@/lib/action";
import { audit } from "@/lib/clinic/common";
import { FEATURES } from "@/lib/clinic/features";
import { POLICY, PROFILE } from "@/lib/clinic/settings";
import { withActor, type Q } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { optionalId, rupees } from "@/lib/fields";
import { publish } from "@/lib/public";

const save = (
  q: Q,
  key: string,
  value: string,
  isPublic = false,
) => q`insert into clinic_settings (key, value, is_public) values (${key}, ${value}, ${isPublic})
  on conflict (key) do update set value = excluded.value, is_public = excluded.is_public, updated_at = now()`;

export const saveProfile = staffAction(async (actor, data) => {
  const link = text(data, "map_url");
  if (link && !/^https:\/\//.test(link)) throw new AppError("INVALID", "The directions link must start with https://");
  await withActor(actor, async (q) => {
    for (const key of Object.keys(PROFILE))
      await save(q, key, text(data, key).slice(0, 4000), data.get(`public_${key}`) === "on");
    await audit(q, actor, "settings.profile");
  });
  publish();
});

export const saveRules = staffAction(async (actor, data) => {
  await withActor(actor, async (q) => {
    for (const [key, p] of Object.entries(POLICY))
      await save(q, key, String(z.coerce.number().int().min(p.min).max(p.max).parse(data.get(key))));
    for (const key of Object.keys(FEATURES)) await save(q, `feature_${key}`, data.get(key) === "on" ? "on" : "off");
    await audit(q, actor, "settings.rules");
  });
});

const id = z.uuid();
const clock = z.string().regex(/^\d{2}:\d{2}$/);
const kind = z.enum(["consultation", "communication"]);

export const addHours = staffAction(async (actor, data) => {
  const opens = clock.parse(data.get("opens")),
    closes = clock.parse(data.get("closes")),
    k = kind.parse(data.get("kind"));
  const days = data.getAll("weekday").map((d) => z.coerce.number().int().min(0).max(6).parse(d));
  if (closes <= opens) throw new AppError("INVALID", "The closing time must be after the opening time.");
  if (!days.length) throw new AppError("INVALID", "Choose at least one day.");
  await withActor(actor, async (q) => {
    if (
      (
        await q`select 1 from availability_rules where kind = ${k} and weekday = any(${days}) and opens < ${closes} and closes > ${opens}`
      ).length
    ) {
      throw new AppError("INVALID", "Those hours overlap with hours already set. Remove the old ones first.");
    }
    for (const d of days)
      await q`insert into availability_rules (kind, weekday, opens, closes) values (${k}, ${d}, ${opens}, ${closes})`;
    await audit(q, actor, "settings.hours");
  });
  publish();
});

export const removeHours = staffAction(async (actor, data) => {
  await withActor(actor, async (q) => {
    await q`delete from availability_rules where id = ${id.parse(data.get("id"))}`;
    await audit(q, actor, "settings.hours");
  });
  publish();
});

export const addException = staffAction(async (actor, data) => {
  const day = z.iso.date().parse(data.get("day")),
    opens = text(data, "opens") || null,
    closes = text(data, "closes") || null;
  if (Boolean(opens) !== Boolean(closes) || (opens && opens >= closes!))
    throw new AppError("INVALID", "Give both times in order, or leave both empty to close all day.");
  const booked = await withActor(actor, async (q) => {
    await q`insert into availability_exceptions (kind, day, opens, closes, note) values (${kind.parse(data.get("kind"))}, ${day}, ${opens}, ${closes}, ${text(data, "note").slice(0, 200)})`;
    await audit(q, actor, "settings.exception", "day", day);
    return q`select 1 from appointments where status = 'BOOKED' and (starts_at at time zone 'Asia/Kathmandu')::date = ${day}`;
  });
  return booked.length ? `Saved. ${booked.length} booked visits that day need moving.` : "Saved";
});

export const removeException = staffAction(async (actor, data) => {
  await withActor(actor, (q) => q`delete from availability_exceptions where id = ${id.parse(data.get("id"))}`);
});

const words = z.string().trim().max(300).default("");
const service = z.object({
  id: optionalId,
  name_en: words.pipe(z.string().min(2)),
  name_ne: words,
  description_en: words,
  description_ne: words,
  duration: z.coerce.number().int().min(5).max(240),
  price: rupees,
});

export const saveService = staffAction(async (actor, data) => {
  const s = service.parse(Object.fromEntries(data)),
    online = data.get("online") === "on";
  await withActor(actor, async (q) => {
    if (s.id)
      await q`update services set name_en = ${s.name_en}, name_ne = ${s.name_ne}, description_en = ${s.description_en}, description_ne = ${s.description_ne}, duration_minutes = ${s.duration}, price_paisa = ${s.price}, online = ${online}, active = ${data.get("active") === "on"} where id = ${s.id}`;
    else
      await q`insert into services (name_en, name_ne, description_en, description_ne, duration_minutes, price_paisa, online) values (${s.name_en}, ${s.name_ne}, ${s.description_en}, ${s.description_ne}, ${s.duration}, ${s.price}, ${online})`;
    await audit(q, actor, "settings.service", "service", s.id ?? "new");
  });
  publish();
});
