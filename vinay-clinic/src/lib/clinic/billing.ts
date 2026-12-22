import { withActor, type Actor, type Q } from "../db";
import { AppError } from "../errors";
import { assertAdmin, audit } from "./common";

export type Invoice = {
  id: string;
  number: number;
  patient_id: string;
  patient_name: string;
  status: "DRAFT" | "ISSUED" | "VOID";
  discount_paisa: number;
  total_paisa: number;
  paid_paisa: number;
  created_at: Date;
  issued_at: Date | null;
  void_reason: string | null;
};
export type Line = { description: string; quantity: number; unit_paisa: number };

export const paymentState = (i: Pick<Invoice, "status" | "total_paisa" | "paid_paisa">) =>
  i.status !== "ISSUED"
    ? i.status
    : i.paid_paisa >= i.total_paisa
      ? "PAID"
      : i.paid_paisa > 0
        ? "PARTIALLY_PAID"
        : "UNPAID";

export const createInvoice = (actor: Actor, patientId: string, lines: Line[], discountPaisa: number) =>
  withActor(actor, async (q) => {
    assertAdmin(actor);
    if (!lines.length) throw new AppError("INVALID", "Add at least one line.");
    const subtotal = lines.reduce((s, l) => s + l.quantity * l.unit_paisa, 0);
    if (subtotal > 2_000_000_000) throw new AppError("INVALID", "That total is too large.");
    if (discountPaisa > subtotal) throw new AppError("INVALID", "The discount is larger than the bill.");
    const [inv] = await q<{ id: string }>`insert into invoices (patient_id, discount_paisa, total_paisa, created_by)
    values (${patientId}, ${discountPaisa}, ${subtotal - discountPaisa}, ${actor.userId}) returning id`;
    for (const l of lines) {
      await q`insert into invoice_items (invoice_id, description, quantity, unit_paisa) values (${inv!.id}, ${l.description}, ${l.quantity}, ${l.unit_paisa})`;
    }
    await audit(q, actor, "invoice.create", "invoice", inv!.id);
    return inv!.id;
  });

async function locked(q: Q, id: string) {
  const [i] = await q<Invoice>`select * from invoices where id = ${id} for update`;
  if (!i) throw new AppError("NOT_FOUND", "We could not find that invoice.");
  const [p] = await q<{
    paid: number;
  }>`select coalesce(sum(case kind when 'PAYMENT' then amount_paisa else -amount_paisa end), 0)::int paid
    from payments where invoice_id = ${id}`;
  return { ...i, paid_paisa: p!.paid };
}

export const issueInvoice = (actor: Actor, id: string) =>
  withActor(actor, async (q) => {
    assertAdmin(actor);
    if ((await locked(q, id)).status !== "DRAFT")
      throw new AppError("INVALID_STATE", "This invoice was already issued or voided.");
    await q`update invoices set status = 'ISSUED', issued_at = now() where id = ${id}`;
    await audit(q, actor, "invoice.issue", "invoice", id);
  });

export const voidInvoice = (actor: Actor, id: string, reason: string) =>
  withActor(actor, async (q) => {
    assertAdmin(actor);
    const i = await locked(q, id);
    if (i.status === "VOID") throw new AppError("INVALID_STATE", "This invoice is already void.");
    if (i.paid_paisa !== 0) throw new AppError("INVALID_STATE", "Refund the payments before voiding this invoice.");
    if (reason.trim().length < 3) throw new AppError("INVALID", "Give a reason for voiding.");
    await q`update invoices set status = 'VOID', void_reason = ${reason.trim().slice(0, 300)} where id = ${id}`;
    await audit(q, actor, "invoice.void", "invoice", id);
  });

export const recordPayment = (
  actor: Actor,
  id: string,
  p: { kind: "PAYMENT" | "REFUND"; amount: number; method: string; note: string; requestKey: string },
) =>
  withActor(actor, async (q) => {
    assertAdmin(actor);
    const i = await locked(q, id);
    if ((await q`select 1 from payments where request_key = ${p.requestKey}`).length) return;
    if (i.status !== "ISSUED") throw new AppError("INVALID_STATE", "Issue the invoice before recording money.");
    if (!Number.isInteger(p.amount) || p.amount <= 0)
      throw new AppError("INVALID", "Enter an amount in rupees, for example 500 or 500.50.");
    if (p.kind === "PAYMENT" && p.amount > i.total_paisa - i.paid_paisa)
      throw new AppError("INVALID", "That is more than the balance due.");
    if (p.kind === "REFUND" && p.amount > i.paid_paisa)
      throw new AppError("INVALID", "That is more than has been paid.");
    await q`insert into payments (invoice_id, kind, amount_paisa, method, note, request_key, created_by)
    values (${id}, ${p.kind}, ${p.amount}, ${p.method}, ${p.note}, ${p.requestKey}, ${actor.userId})`;
    await audit(q, actor, p.kind === "PAYMENT" ? "payment.record" : "payment.refund", "invoice", id);
  });

export const listInvoices = (
  q: Q,
  f: { id?: string; patientId?: string } = {},
) => q<Invoice>`select i.*, p.full_name as patient_name,
    coalesce((select sum(case x.kind when 'PAYMENT' then x.amount_paisa else -x.amount_paisa end) from payments x where x.invoice_id = i.id), 0)::int as paid_paisa
  from invoices i join patients p on p.id = i.patient_id
  where (${f.id ?? null}::uuid is null or i.id = ${f.id ?? null}::uuid)
    and (${f.patientId ?? null}::uuid is null or i.patient_id = ${f.patientId ?? null}::uuid)
  order by i.created_at desc limit 200`;
