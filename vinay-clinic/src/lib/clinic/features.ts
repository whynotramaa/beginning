import type { Q } from "../db";

export const FEATURES = {
  messaging: { label: "Messages between patients and the doctor", on: true },
  pharmacy: { label: "Pharmacy stock and dispensing", on: true },
  panchakarma: { label: "Panchakarma rooms, therapists and sessions", on: true },
  memberships: { label: "Health care packages", on: true },
  documents: {
    label: "Medical report uploads. PDFs are not virus scanned, so read the README before switching this on",
    on: false,
  },
} as const;
export type Feature = keyof typeof FEATURES;
export type Flags = Record<Feature, boolean>;

export async function flags(q: Q): Promise<Flags> {
  const rows = await q<{
    key: string;
    value: string;
  }>`select key, value from clinic_settings where key like 'feature\\_%'`;
  return Object.fromEntries(
    Object.entries(FEATURES).map(([key, f]) => {
      const saved = rows.find((r) => r.key === `feature_${key}`)?.value;
      return [key, saved ? saved === "on" : f.on];
    }),
  ) as Flags;
}
