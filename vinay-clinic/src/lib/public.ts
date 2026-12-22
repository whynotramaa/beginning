import { unstable_cache } from "next/cache";
import type { Service } from "./clinic/booking";
import { packages } from "./clinic/memberships";
import { publicProfile } from "./clinic/settings";
import { PUBLIC, withActor } from "./db";

export const CLINIC_TAG = "clinic";

export const clinicInfo = unstable_cache(() => withActor(PUBLIC, async (q) => ({
  profile: await publicProfile(q),
  services: await q<Service>`select id, name_en, name_ne, description_en, description_ne, duration_minutes, price_paisa from services where active and online order by created_at, name_en`,
  hours: await q<{ weekday: number; opens: string; closes: string }>`select weekday, opens, closes from availability_rules where kind = 'consultation' order by weekday, opens`,
  packages: await packages(q, true),
})), ["clinic-info"], { tags: [CLINIC_TAG], revalidate: 3600 });
