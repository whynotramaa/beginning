import type { Q } from "../db";

export const POLICY = {
  policy_cancel_hours: {
    label: "Patients can cancel or move a visit until this many hours before",
    value: 2,
    min: 0,
    max: 168,
  },
  policy_lead_minutes: { label: "Shortest notice for an online booking, in minutes", value: 30, min: 0, max: 2880 },
  policy_horizon_days: { label: "How many days ahead patients can book", value: 30, min: 1, max: 180 },
  policy_max_upcoming: { label: "Upcoming visits allowed per patient", value: 3, min: 1, max: 20 },
} as const;

export const PROFILE = {
  address: "Clinic address",
  phone: "Clinic phone (not the doctor's personal number)",
  email: "Clinic email",
  map_url: "Directions link",
  about_en: "About the clinic (English)",
  about_ne: "About the clinic (Nepali)",
  doctor_name: "Doctor's name",
  doctor_designation: "Doctor's designation",
  doctor_qualification: "Qualification",
  doctor_registration: "Doctor's council registration",
  clinic_registration: "Clinic or pharmacy registration",
  package_en: "Health care package (English)",
  package_ne: "Health care package (Nepali)",
} as const;
export type ProfileKey = keyof typeof PROFILE;

export type Setting = { key: string; value: string; is_public: boolean };
export const allSettings = async (q: Q) =>
  Object.fromEntries(
    (await q<Setting>`select key, value, is_public from clinic_settings`).map((s) => [s.key, s]),
  ) as Record<string, Setting | undefined>;

export async function publicProfile(q: Q): Promise<Partial<Record<ProfileKey, string>>> {
  const rows = await q<Setting>`select key, value from clinic_settings where is_public and value <> ''`;
  return Object.fromEntries(rows.filter((r) => r.key in PROFILE).map((r) => [r.key, r.value]));
}

export async function policy(q: Q) {
  const rows = await q<Setting>`select key, value from clinic_settings where key like 'policy\\_%'`;
  const get = (k: keyof typeof POLICY) => {
    const saved = rows.find((r) => r.key === k)?.value;
    return saved ? Number(saved) : POLICY[k].value;
  };
  return {
    cancelHours: get("policy_cancel_hours"),
    leadMinutes: get("policy_lead_minutes"),
    horizonDays: get("policy_horizon_days"),
    maxUpcoming: get("policy_max_upcoming"),
  };
}
