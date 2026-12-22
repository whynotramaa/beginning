import { notFound } from "next/navigation";
import { Printer } from "runeicons-react";
import { z } from "zod";
import { listInvoices } from "@/lib/clinic/billing";
import { withActor } from "@/lib/db";
import { i18n } from "@/lib/i18n";
import { requirePatient } from "@/lib/session";
import { ButtonLink } from "@/ui/core";
import { PrintButton } from "@/ui/interactive";
import { InvoiceSheet, invoiceDetail } from "@/ui/invoice";

export const metadata = { title: "Bill" };

export default async function Bill({ params }: { params: Promise<{ id: string }> }) {
  const [{ t, lang }, { actor }, { id }] = await Promise.all([i18n(), requirePatient(), params]);
  if (!z.uuid().safeParse(id).success) notFound();
  const data = await withActor(actor, async (q) => ({
    invoice: (await listInvoices(q, { id }))[0],
    ...(await invoiceDetail(q, id)),
  }));
  if (!data.invoice) notFound();
  return (
    <div className="grid gap-4">
      <div className="no-print flex justify-between gap-2">
        <ButtonLink href="/patient/billing" variant="ghost" className="bleed-start">
          {t.common.back}
        </ButtonLink>
        <PrintButton>
          <Printer size={18} />
          {t.records.print}
        </PrintButton>
      </div>
      <InvoiceSheet invoice={data.invoice} lines={data.lines} payments={data.payments} t={t} lang={lang} />
    </div>
  );
}
