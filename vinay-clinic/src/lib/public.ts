import { unstable_cache, updateTag } from "next/cache";
import { freeSlots, type Service } from "./clinic/booking";
import { packages } from "./clinic/memberships";
import { publicProfile } from "./clinic/settings";
import { addDays, today } from "./format";
import { PUBLIC, withActor } from "./db";

const CLINIC_TAG = "clinic";
export const publish = () => updateTag(CLINIC_TAG);

export const clinicInfo = unstable_cache(
  () =>
    withActor(PUBLIC, async (q) => ({
      profile: await publicProfile(q),
      services:
        await q<Service>`select id, name_en, name_ne, description_en, description_ne, duration_minutes, price_paisa from services where active and online order by created_at, name_en`,
      hours: await q<{
        weekday: number;
        opens: string;
        closes: string;
      }>`select weekday, opens, closes from availability_rules where kind = 'consultation' order by weekday, opens`,
      packages: await packages(q, true),
    })),
  ["clinic-info"],
  { tags: [CLINIC_TAG], revalidate: 3600 },
);

const LOOK_AHEAD_DAYS = 14;

const findTimes = unstable_cache(
  async (_minute: number) => {
    const [service] = await withActor(
      PUBLIC,
      (q) => q<{ id: string }>`select id from services where active and online order by created_at limit 1`,
    );
    if (!service) return null;
    for (let i = 0; i < LOOK_AHEAD_DAYS; i++) {
      const day = addDays(today(), i);
      const slots = await freeSlots(day, service.id);
      if (slots.length) return { day, service: service.id, slots: slots.slice(0, 6).map((s) => s.toISOString()) };
    }
    return null;
  },
  ["next-times"],
  { tags: [CLINIC_TAG], revalidate: 60 },
);

export const nextTimes = () => findTimes(Math.floor(Date.now() / 60_000));
