import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import { chartSchema } from "@/lib/clinic/chart";
import { createOwnProfile } from "@/lib/clinic/patients";
import { SYSTEM, pool, withActor, type Actor } from "@/lib/db";
import { addDays, today } from "@/lib/format";

export async function user(
  role: "PATIENT" | "DOCTOR,SUPER_ADMIN" | "SUPER_ADMIN" = "PATIENT",
): Promise<Actor & { userId: string }> {
  const id = randomUUID();
  await pool().query(
    `insert into "user" (id, name, email, "emailVerified", role) values ($1, 'Test Person', $2, true, $3)`,
    [id, `${id}@example.com`, role],
  );
  return { userId: id, doctor: role.includes("DOCTOR"), admin: role.includes("SUPER_ADMIN") };
}

export const person = (full_name = "Sita Thapa") =>
  ({ full_name, dob: "1980-02-03", sex: "female", phone: null, address: "", emergency_contact: "" }) as const;

export async function patient(name?: string) {
  const actor = await user();
  return { actor, patientId: await createOwnProfile(actor, person(name), "self") };
}

export async function service(minutes = 15) {
  const [s] = await withActor(
    { ...SYSTEM, admin: true },
    (q) => q<{ id: string }>`insert into services (name_en, duration_minutes) values ('OPD', ${minutes}) returning id`,
  );
  return s!.id;
}

export async function openAllDay() {
  await withActor({ ...SYSTEM, admin: true }, async (q) => {
    await q`delete from availability_rules`;
    await q`delete from availability_exceptions`;
    for (let d = 0; d < 7; d++)
      for (const kind of ["consultation", "communication"]) {
        await q`insert into availability_rules (kind, weekday, opens, closes) values (${kind}, ${d}, '00:00', '23:45')`;
      }
  });
}

export const inDays = (n: number) => addDays(today(), n);
export const code = (c: string) => expect.objectContaining({ code: c });
export const chart = (over: object = {}) =>
  chartSchema.parse({
    complaint: "Cough",
    shared: { assessment: "Shared words" },
    provisional: "Doctor only words",
    items: [{ name: "Medicine A", dose: "1", dose_unit: "tablet", times: ["morning"], days: 5 }],
    ...over,
  });
