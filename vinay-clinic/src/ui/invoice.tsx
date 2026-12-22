import { brand } from "@/lib/brand";
import { paymentState, type Invoice, type Line } from "@/lib/clinic/billing";
import type { Q } from "@/lib/db";
import { fmtDate, npr } from "@/lib/format";
import type { Messages } from "@/messages/en";
import { Mark } from "./art";
import { Badge, Facts, type Tone } from "./core";

export type Payment = {
  id: string;
  kind: "PAYMENT" | "REFUND";
  amount_paisa: number;
  method: "cash" | "bank" | "digital";
  note: string;
  created_at: Date;
};
const TONES: Record<string, Tone | undefined> = { PAID: "good", PARTIALLY_PAID: "warn", UNPAID: "live" };

export const invoiceDetail = async (q: Q, id: string) => ({
  lines: await q<Line & { id: string }>`select * from invoice_items where invoice_id = ${id} order by description`,
  payments: await q<Payment>`select * from payments where invoice_id = ${id} order by created_at`,
});

export const PaymentBadge = ({ invoice, t }: { invoice: Invoice; t: Messages["bills"] }) => (
  <Badge tone={TONES[paymentState(invoice)]}>{t.state[paymentState(invoice)]}</Badge>
);

export function InvoiceSheet({
  invoice: i,
  lines,
  payments,
  t,
  lang,
}: {
  invoice: Invoice;
  lines: (Line & { id: string })[];
  payments: Payment[];
  t: Messages;
  lang: string;
}) {
  const b = t.bills;
  const total = (label: string, value: number, strong?: boolean) => (
    <div className={`flex justify-between gap-8 ${strong ? "text-heading font-semibold" : ""}`}>
      <dt>{label}</dt>
      <dd className="num">{npr(value)}</dd>
    </div>
  );
  return (
    <article className="card grid gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div className="flex items-center gap-3">
          <Mark size={48} />
          <div>
            <p className="font-head text-heading font-semibold">{lang === "ne" ? brand.ne : brand.en}</p>
            <p className="num text-ink2">
              {b.invoice} {i.number}
            </p>
          </div>
        </div>
        <PaymentBadge invoice={i} t={b} />
      </header>
      <Facts
        items={[
          [t.records.patient, i.patient_name],
          [t.records.date, fmtDate(i.issued_at ?? i.created_at, lang)],
          ...(i.void_reason ? [[b.state.VOID, i.void_reason] as [string, string]] : []),
        ]}
      />
      <table className="data-table">
        <thead>
          <tr>
            <th>{b.item}</th>
            <th className="r">{b.qty}</th>
            <th className="r max-sm:hidden">{b.price}</th>
            <th className="r">{b.amount}</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.id}>
              <td>{l.description}</td>
              <td className="num r">{l.quantity}</td>
              <td className="num r max-sm:hidden">{npr(l.unit_paisa)}</td>
              <td className="num r">{npr(l.quantity * l.unit_paisa)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="ml-auto grid w-full max-w-xs gap-2">
        {i.discount_paisa > 0 && total(b.discount, -i.discount_paisa)}
        {total(b.total, i.total_paisa, true)}
        {total(b.paid, i.paid_paisa)}
        {i.status === "ISSUED" && total(b.due, i.total_paisa - i.paid_paisa, true)}
      </dl>
      {payments.length > 0 && (
        <section>
          <h2 className="mb-3 text-heading">{b.received}</h2>
          <ul className="rows">
            {payments.map((p) => (
              <li key={p.id} className="flex justify-between gap-4">
                <span>
                  {p.kind === "REFUND" ? b.refund : b.payment} · {b.method[p.method]}
                  <span className="block text-label text-ink3">
                    {fmtDate(p.created_at, lang)}
                    {p.note && ` · ${p.note}`}
                  </span>
                </span>
                <span className="num">
                  {p.kind === "REFUND" && "-"}
                  {npr(p.amount_paisa)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
