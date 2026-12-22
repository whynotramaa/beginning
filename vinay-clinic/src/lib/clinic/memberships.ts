import { withActor, type Actor, type Q } from "../db";
import { AppError } from "../errors";
import { addDays, today } from "../format";
import { assertAdmin, assertDoctor, audit } from "./common";

export type Benefit = { id: string; name_en: string; name_ne: string; uses: number | null };
export type HealthPackage = {
  id: string;
  name_en: string;
  name_ne: string;
  terms_en: string;
  terms_ne: string;
  price_paisa: number;
  months: number;
  is_public: boolean;
  active: boolean;
  benefits: Benefit[];
};
export type Membership = {
  id: string;
  patient_id: string;
  patient_name: string;
  package_id: string;
  name_en: string;
  name_ne: string;
  terms_en: string;
  terms_ne: string;
  starts_on: string;
  ends_on: string;
  status: string;
  invoice_id: string;
  benefits: (Benefit & { used: number })[];
};

export const packages = (
  q: Q,
  onlyPublic = false,
) => q<HealthPackage>`select h.*, coalesce((select jsonb_agg(b order by b.name_en)
    from package_benefits b where b.package_id = h.id), '[]') benefits
  from health_packages h where not ${onlyPublic} or (h.is_public and h.active) order by h.created_at`;

export const memberships = (q: Q, patientId?: string) => q<Membership>`select m.*, p.full_name as patient_name,
    h.name_en, h.name_ne, h.terms_en, h.terms_ne,
    coalesce((select jsonb_agg(to_jsonb(b) || jsonb_build_object('used',
      (select count(*) from benefit_usage u where u.membership_id = m.id and u.benefit_id = b.id)) order by b.name_en)
      from package_benefits b where b.package_id = h.id), '[]') benefits
  from memberships m join health_packages h on h.id = m.package_id join patients p on p.id = m.patient_id
  where (${patientId ?? null}::uuid is null or m.patient_id = ${patientId ?? null}::uuid) order by m.ends_on desc limit 200`;

export const createPackage = (
  actor: Actor,
  i: Omit<HealthPackage, "id" | "active" | "benefits"> & { benefits: { name: string; uses: number | null }[] },
) =>
  withActor(actor, async (q) => {
    assertAdmin(actor);
    const [p] = await q<{
      id: string;
    }>`insert into health_packages (name_en, name_ne, terms_en, terms_ne, price_paisa, months, is_public)
      values (${i.name_en}, ${i.name_ne}, ${i.terms_en}, ${i.terms_ne}, ${i.price_paisa}, ${i.months}, ${i.is_public}) returning id`;
    for (const b of i.benefits)
      await q`insert into package_benefits (package_id, name_en, uses) values (${p!.id}, ${b.name}, ${b.uses})`;
    await audit(q, actor, "package.create", "health_package", p!.id);
  });

export const activate = (actor: Actor, patientId: string, packageId: string) =>
  withActor(actor, async (q) => {
    assertAdmin(actor);
    await q`select pg_advisory_xact_lock(hashtext(${patientId + packageId}))`;
    const [p] = await q<HealthPackage>`select * from health_packages where id = ${packageId} and active`;
    if (!p) throw new AppError("NOT_FOUND", "That package is not offered.");
    const [last] = await q<{
      ends_on: string;
    }>`select ends_on from memberships where patient_id = ${patientId} and package_id = ${packageId}
    and status = 'ACTIVE' and ends_on > ${today()} order by ends_on desc limit 1`;
    if (last && last.ends_on > addDays(today(), 60))
      throw new AppError("DUPLICATE", "This patient already has the package. Renew it in its last 60 days.");
    const start = last?.ends_on ?? today();
    const [inv] = await q<{ id: string }>`insert into invoices (patient_id, total_paisa, status, issued_at, created_by)
    values (${patientId}, ${p.price_paisa}, 'ISSUED', now(), ${actor.userId}) returning id`;
    await q`insert into invoice_items (invoice_id, description, quantity, unit_paisa) values (${inv!.id}, ${p.name_en}, 1, ${p.price_paisa})`;
    const [m] = await q<{ id: string }>`insert into memberships (patient_id, package_id, starts_on, ends_on, invoice_id)
    values (${patientId}, ${packageId}, ${start}, (${start}::date + make_interval(months => ${p.months}))::date, ${inv!.id}) returning id`;
    await audit(q, actor, last ? "membership.renew" : "membership.activate", "membership", m!.id);
    return m!.id;
  });

export const redeem = (actor: Actor, membershipId: string, benefitId: string, requestKey: string) =>
  withActor(actor, async (q) => {
    assertDoctor(actor);
    const [m] = await q<Membership>`select * from memberships where id = ${membershipId} for update`;
    if (!m) throw new AppError("NOT_FOUND", "We could not find that membership.");
    if ((await q`select 1 from benefit_usage where request_key = ${requestKey}`).length) return;
    if (m.status !== "ACTIVE" || m.starts_on > today() || m.ends_on <= today())
      throw new AppError("INVALID_STATE", "This membership is not active today.");
    const [b] = await q<Benefit & { used: number }>`select b.*, (select count(*) from benefit_usage u
      where u.membership_id = ${membershipId} and u.benefit_id = b.id)::int used
    from package_benefits b where b.id = ${benefitId} and b.package_id = ${m.package_id}`;
    if (!b) throw new AppError("NOT_FOUND", "That benefit is not part of this package.");
    if (b.uses !== null && b.used >= b.uses) throw new AppError("USED_UP", "This benefit is used up.");
    await q`insert into benefit_usage (membership_id, benefit_id, request_key, actor) values (${membershipId}, ${benefitId}, ${requestKey}, ${actor.userId})`;
    await audit(q, actor, "membership.redeem", "membership", membershipId);
  });

export const cancelMembership = (actor: Actor, id: string) =>
  withActor(actor, async (q) => {
    assertDoctor(actor);
    const done =
      await q`update memberships set status = 'CANCELLED' where id = ${id} and status = 'ACTIVE' returning id`;
    if (!done.length) throw new AppError("INVALID_STATE", "This membership is not active.");
    await audit(q, actor, "membership.cancel", "membership", id);
  });
