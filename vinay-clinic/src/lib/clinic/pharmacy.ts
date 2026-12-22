import { withActor, type Actor, type Q } from "../db";
import { AppError } from "../errors";
import { today } from "../format";
import type { Item } from "./chart";
import { assertDoctor, audit } from "./common";

export type Batch = {
  id: string;
  medicine_id: string;
  medicine: string;
  formulation: string;
  strength: string;
  batch_no: string;
  expires_on: string;
  price_paisa: number;
  cost_paisa: number;
  location: string;
  quantity: number;
};
export type Dispensing = {
  id: string;
  patient_id: string;
  patient_name: string;
  items: Item[];
  status: string;
  invoice_id: string | null;
  created_at: Date;
};
export type Movement = {
  id: number;
  medicine: string;
  batch_no: string;
  kind: string;
  delta: number;
  note: string;
  at: Date;
};
export const ADJUSTMENTS = ["RETURN", "ADJUST", "EXPIRED", "DAMAGED"] as const;

const guardStock = async <T>(work: Promise<T>) => {
  try {
    return await work;
  } catch (e) {
    const { constraint, code } = e as { constraint?: string; code?: string };
    if (constraint === "enough_stock") throw new AppError("NO_STOCK", "There is not enough stock in that batch.");
    if (code === "23514") throw new AppError("INVALID", "That quantity does not fit this kind of movement.");
    if (code === "23505") throw new AppError("DUPLICATE", "That batch number already exists for this medicine.");
    throw e;
  }
};

export const addBatch = (
  actor: Actor,
  b: {
    medicineId: string;
    batchNo: string;
    expiresOn: string;
    purchasedOn: string;
    cost: number;
    price: number;
    location: string;
    quantity: number;
  },
) =>
  guardStock(
    withActor(actor, async (q) => {
      assertDoctor(actor);
      if (b.expiresOn <= today()) throw new AppError("INVALID", "This batch has already expired.");
      const [row] = await q<{
        id: string;
      }>`insert into medicine_batches (medicine_id, batch_no, expires_on, purchased_on, cost_paisa, price_paisa, location)
    values (${b.medicineId}, ${b.batchNo}, ${b.expiresOn}, ${b.purchasedOn}, ${b.cost}, ${b.price}, ${b.location}) returning id`;
      await q`insert into stock_movements (batch_id, kind, delta, actor) values (${row!.id}, 'PURCHASE', ${b.quantity}, ${actor.userId})`;
      await audit(q, actor, "stock.purchase", "batch", row!.id);
      return row!.id;
    }),
  );

export const adjustStock = (
  actor: Actor,
  batchId: string,
  kind: (typeof ADJUSTMENTS)[number],
  delta: number,
  note: string,
) =>
  guardStock(
    withActor(actor, async (q) => {
      assertDoctor(actor);
      if (note.length < 3) throw new AppError("INVALID", "Give a short reason.");
      await q`insert into stock_movements (batch_id, kind, delta, note, actor) values (${batchId}, ${kind}, ${delta}, ${note}, ${actor.userId})`;
      await audit(q, actor, `stock.${kind.toLowerCase()}`, "batch", batchId);
    }),
  );

export async function requestDispensing(q: Q, encounterId: string, revision: number, patientId: string, items: Item[]) {
  await q`update dispensing_requests set status = 'CANCELLED', closed_at = now() where encounter_id = ${encounterId} and status = 'PENDING'`;
  if (!items.length) return;
  await q`insert into dispensing_requests (encounter_id, revision, patient_id, items) values (${encounterId}, ${revision}, ${patientId}, ${JSON.stringify(items)})`;
}

export type Pick = { batchId: string; quantity: number; item: number };

export const dispense = (actor: Actor, id: string, picks: Pick[], substitution: string) =>
  guardStock(
    withActor(actor, async (q) => {
      assertDoctor(actor);
      const [r] = await q<Dispensing>`select * from dispensing_requests where id = ${id} for update`;
      if (r?.status !== "PENDING") throw new AppError("INVALID_STATE", "This request was already handled.");
      if (!picks.length) throw new AppError("INVALID", "Choose at least one batch and quantity.");
      const lines = [];
      for (const p of [...picks].sort((a, b) => a.batchId.localeCompare(b.batchId))) {
        const [b] =
          await q<Batch>`select b.*, m.name as medicine from medicine_batches b join medicines m on m.id = b.medicine_id where b.id = ${p.batchId} for update of b`;
        const item = r.items[p.item];
        if (!b || !item) throw new AppError("INVALID", "That batch does not exist.");
        if (b.expires_on <= today()) throw new AppError("EXPIRED", `Batch ${b.batch_no} of ${b.medicine} has expired.`);
        if (b.medicine.toLowerCase() !== item.name.toLowerCase() && substitution.length < 3) {
          throw new AppError(
            "SUBSTITUTION",
            `${b.medicine} is not what was prescribed (${item.name}). Write a reason to approve the substitution.`,
          );
        }
        await q`insert into stock_movements (batch_id, kind, delta, note, request_id, actor)
      values (${b.id}, 'DISPENSE', ${-p.quantity}, ${substitution}, ${id}, ${actor.userId})`;
        lines.push({ description: `${b.medicine} (batch ${b.batch_no})`, quantity: p.quantity, unit: b.price_paisa });
      }
      const total = lines.reduce((s, l) => s + l.quantity * l.unit, 0);
      await q`select set_config('app.admin', 'on', true)`;
      const [inv] = await q<{
        id: string;
      }>`insert into invoices (patient_id, total_paisa, created_by) values (${r.patient_id}, ${total}, ${actor.userId}) returning id`;
      for (const l of lines) {
        await q`insert into invoice_items (invoice_id, description, quantity, unit_paisa) values (${inv!.id}, ${l.description}, ${l.quantity}, ${l.unit})`;
      }
      await q`select set_config('app.admin', ${actor.admin ? "on" : "off"}, true)`;
      await q`update dispensing_requests set status = 'DISPENSED', closed_at = now(), invoice_id = ${inv!.id} where id = ${id}`;
      await audit(q, actor, "pharmacy.dispense", "dispensing_request", id);
      return inv!.id;
    }),
  );

export const cancelDispensing = (actor: Actor, id: string) =>
  withActor(actor, async (q) => {
    assertDoctor(actor);
    const done =
      await q`update dispensing_requests set status = 'CANCELLED', closed_at = now() where id = ${id} and status = 'PENDING' returning id`;
    if (!done.length) throw new AppError("INVALID_STATE", "This request was already handled.");
    await audit(q, actor, "pharmacy.cancel", "dispensing_request", id);
  });

export const batches = (q: Q) => q<Batch>`select b.*, m.name as medicine, m.formulation, m.strength
  from medicine_batches b join medicines m on m.id = b.medicine_id where b.quantity > 0 order by lower(m.name), b.expires_on`;

export const dispensingQueue = (
  q: Q,
) => q<Dispensing>`select d.*, p.full_name as patient_name from dispensing_requests d
  join patients p on p.id = d.patient_id where d.status = 'PENDING' order by d.created_at limit 50`;

export const movements = (q: Q) => q<Movement>`select s.*, m.name as medicine, b.batch_no from stock_movements s
  join medicine_batches b on b.id = s.batch_id join medicines m on m.id = b.medicine_id order by s.id desc limit 50`;

export const stockAlerts = (q: Q) => q<{
  id: string;
  name: string;
  reorder_level: number;
  usable: number;
  expired: number;
  soon: number;
}>`
  select * from (select m.id, m.name, m.reorder_level,
    coalesce(sum(b.quantity) filter (where b.expires_on > ${today()}::date), 0)::int usable,
    coalesce(sum(b.quantity) filter (where b.expires_on <= ${today()}::date), 0)::int expired,
    coalesce(sum(b.quantity) filter (where b.expires_on > ${today()}::date and b.expires_on <= ${today()}::date + 60), 0)::int soon
    from medicines m left join medicine_batches b on b.medicine_id = m.id where m.active group by m.id) x
  where usable < reorder_level or expired > 0 or soon > 0 order by name`;
