import { createHash, randomInt } from "node:crypto";
import { z } from "zod";
import { withActor, type Actor, type Q } from "../db";
import { AppError } from "../errors";
import { normalizePhone, today } from "../format";
import { assertDoctor, assertPatient, audit } from "./common";

export type Patient = {
  id: string;
  code: number;
  full_name: string;
  dob: string | null;
  sex: string;
  phone: string | null;
  language: string;
  address: string;
  emergency_contact: string;
  created_at: Date;
};
export type Profile = Patient & { relation: string };
export const RELATIONS = ["child", "parent", "spouse", "other"] as const;

export const patientSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  dob: z
    .union([z.literal(""), z.iso.date()])
    .default("")
    .refine((d) => !d || (d > "1900-01-01" && d <= today()), "Enter a real date of birth"),
  sex: z.enum(["female", "male", "other", "unspecified"]).default("unspecified"),
  phone: z
    .string()
    .trim()
    .default("")
    .transform((v, ctx) => {
      if (!v) return null;
      const phone = normalizePhone(v);
      if (!phone) ctx.addIssue({ code: "custom", message: "Enter a valid Nepal phone number" });
      return phone;
    }),
  address: z.string().trim().max(300).default(""),
  emergency_contact: z.string().trim().max(200).default(""),
});
export type PatientInput = z.infer<typeof patientSchema>;

export const profiles = (q: Q, actor: Actor) => q<Profile>`select p.*, l.relation from patients p
  join patient_links l on l.patient_id = p.id where l.user_id = ${actor.userId} and l.revoked_at is null
  order by (l.relation = 'self') desc, p.full_name`;

const insert = (
  q: Q,
  actor: Actor,
  i: PatientInput,
) => q<Patient>`insert into patients (full_name, dob, sex, phone, address, emergency_contact, created_by)
  values (${i.full_name}, ${i.dob || null}, ${i.sex}, ${i.phone}, ${i.address}, ${i.emergency_contact}, ${actor.userId}) returning *`;

export const createOwnProfile = (actor: Actor, input: PatientInput, relation: string) =>
  withActor({ ...actor, system: true }, async (q) => {
    await q`select pg_advisory_xact_lock(hashtext(${actor.userId}))`;
    const mine = await profiles(q, actor);
    if (relation === "self" && mine.some((p) => p.relation === "self"))
      throw new AppError("DUPLICATE", "Your profile already exists.");
    if (mine.length >= 10) throw new AppError("TOO_MANY", "You have reached the limit of 10 profiles.");
    const [p] = await insert(q, actor, input);
    await q`insert into patient_links (user_id, patient_id, relation) values (${actor.userId}, ${p!.id}, ${relation})`;
    await audit(q, actor, "patient.create", "patient", p!.id);
    return p!.id;
  });

export const updatePatient = (actor: Actor, id: string, i: PatientInput) =>
  withActor(actor, async (q) => {
    await assertPatient(q, actor, id);
    await q`update patients set full_name = ${i.full_name}, dob = ${i.dob || null}, sex = ${i.sex}, phone = ${i.phone},
    address = ${i.address}, emergency_contact = ${i.emergency_contact}, updated_at = now() where id = ${id}`;
    await audit(q, actor, "patient.update", "patient", id);
  });

export const revokeLink = (actor: Actor, patientId: string) =>
  withActor(actor, async (q) => {
    const gone = await q`update patient_links set revoked_at = now()
    where user_id = ${actor.userId} and patient_id = ${patientId} and relation <> 'self' and revoked_at is null returning patient_id`;
    if (!gone.length) throw new AppError("NOT_FOUND", "We could not find that family profile.");
    await audit(q, actor, "family.revoke", "patient", patientId);
  });

export const registerWalkIn = (actor: Actor, input: PatientInput, confirmed: boolean) =>
  withActor(actor, async (q) => {
    assertDoctor(actor);
    if (!confirmed) {
      const same = await q<{ full_name: string; code: number }>`select full_name, code from patients
      where lower(full_name) = lower(${input.full_name}) or (${input.phone}::text is not null and phone = ${input.phone}::text) limit 3`;
      if (same.length) {
        throw new AppError(
          "POSSIBLE_DUPLICATE",
          `Possible match: ${same.map((s) => `${s.full_name} (#${s.code})`).join(", ")}. Search for them first, or tick "This is a new patient".`,
        );
      }
    }
    const [p] = await insert(q, actor, input);
    await audit(q, actor, "patient.walk_in", "patient", p!.id);
    return p!.id;
  });

const digest = (code: string) =>
  createHash("sha256")
    .update(code.toUpperCase().replace(/[^A-Z0-9]/g, ""))
    .digest("hex");
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export const createClaim = (actor: Actor, patientId: string) =>
  withActor(actor, async (q) => {
    assertDoctor(actor);
    await assertPatient(q, actor, patientId);
    const raw = Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
    await q`update patient_claims set expires_at = now() where patient_id = ${patientId} and used_at is null and expires_at > now()`;
    await q`insert into patient_claims (code_hash, patient_id, created_by, expires_at)
    values (${digest(raw)}, ${patientId}, ${actor.userId}, now() + interval '24 hours')`;
    await audit(q, actor, "patient.claim_code", "patient", patientId);
    return `${raw.slice(0, 5)}-${raw.slice(5)}`;
  });

export const redeemClaim = (actor: Actor, code: string, relation: string) =>
  withActor({ ...actor, system: true }, async (q) => {
    const [c] = await q<{ patient_id: string }>`update patient_claims set used_at = now()
    where code_hash = ${digest(code)} and used_at is null and expires_at > now() returning patient_id`;
    if (!c) throw new AppError("INVALID", "That code is wrong or has expired. Ask the clinic for a new one.");
    if (
      relation === "self" &&
      (
        await q`select 1 from patient_links where user_id = ${actor.userId} and relation = 'self' and revoked_at is null`
      ).length
    ) {
      throw new AppError("DUPLICATE", "You already have your own profile. Choose how you are related to this person.");
    }
    await q`insert into patient_links (user_id, patient_id, relation) values (${actor.userId}, ${c.patient_id}, ${relation})
    on conflict (user_id, patient_id) do update set revoked_at = null, relation = excluded.relation, consented_at = now()`;
    await audit(q, actor, "family.link", "patient", c.patient_id);
  });

export const searchPatients = (q: Q, term: string, page: number) => {
  const phone = normalizePhone(term);
  const code = /^#?\d{4,}$/.test(term) && !phone ? Number(term.replace("#", "").slice(0, 15)) : null;
  return q<Patient>`select * from patients where ${term} = '' or full_name ilike '%' || ${term} || '%'
    or phone = ${phone}::text or code = ${code}::bigint order by created_at desc limit 21 offset ${page * 20}`;
};
