import Link from "next/link";
import { listInvoices } from "@/lib/clinic/billing";
import { withActor } from "@/lib/db";
import { fmtDate, npr } from "@/lib/format";
import { i18n } from "@/lib/i18n";
import { requirePatient } from "@/lib/session";
import { Card, Empty, Page } from "@/ui/core";
import { PaymentBadge } from "@/ui/invoice";

export const metadata = { title: "Bills" };

export default async function Bills() {
  const [{ t, lang }, { actor, active }] = await Promise.all([i18n(), requirePatient()]);
  const invoices = await withActor(actor, (q) => listInvoices(q, { patientId: active.id }));
  return (
    <Page title={t.bills.title} lead={active.full_name}>
      <Card>
        {invoices.length ? (
          <ul className="rows">
            {invoices.map((i) => (
              <li key={i.id}>
                <Link href={`/patient/billing/${i.id}`} className="flex items-center gap-4">
                  <span className="min-w-0 flex-1">
                    <span className="num block font-semibold">
                      {t.bills.invoice} {i.number}
                    </span>
                    <span className="text-ink2">{fmtDate(i.issued_at ?? i.created_at, lang)}</span>
                  </span>
                  <span className="num font-semibold">{npr(i.total_paisa)}</span>
                  <PaymentBadge invoice={i} t={t.bills} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title={t.bills.none}>{t.bills.noneLead}</Empty>
        )}
      </Card>
    </Page>
  );
}
