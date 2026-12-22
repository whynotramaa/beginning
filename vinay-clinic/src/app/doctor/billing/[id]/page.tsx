import { notFound } from "next/navigation";
import { Printer } from "runeicons-react";
import { z } from "zod";
import { listInvoices } from "@/lib/clinic/billing";
import { withActor } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { en } from "@/messages/en";
import { ButtonLink, Card } from "@/ui/core";
import { ActionForm, Field, Hidden, HoldSubmit, RequestKey, Select, Submit } from "@/ui/form";
import { PrintButton, Sheet } from "@/ui/interactive";
import { InvoiceSheet, invoiceDetail } from "@/ui/invoice";
import { issue, pay, voidBill } from "../../money";

export const metadata = { title: "Bill" };

const PaymentForm = ({ id, kind, max }: { id: string; kind: "PAYMENT" | "REFUND"; max: number }) => (
  <ActionForm action={pay} reset className="grid gap-5">
    <Hidden id={id} kind={kind} />
    <RequestKey />
    <Field label="Amount (NPR)" name="amount" inputMode="decimal" required defaultValue={String(max / 100)} />
    <Select
      label="How"
      name="method"
      options={[
        ["cash", "Cash"],
        ["bank", "Bank transfer"],
        ["digital", "Digital payment"],
      ]}
    />
    <Field label="Note" hint="For example the bank reference" name="note" maxLength={200} />
    <Submit>{kind === "PAYMENT" ? "Record payment" : "Record refund"}</Submit>
  </ActionForm>
);

export default async function Bill({ params }: { params: Promise<{ id: string }> }) {
  const [{ actor }, { id }] = await Promise.all([requireStaff(), params]);
  if (!z.uuid().safeParse(id).success) notFound();
  const {
    invoice: i,
    lines,
    payments,
  } = await withActor(actor, async (q) => ({
    invoice: (await listInvoices(q, { id }))[0],
    ...(await invoiceDetail(q, id)),
  }));
  if (!i) notFound();
  const due = i.total_paisa - i.paid_paisa;
  return (
    <div className="grid gap-4">
      <div className="no-print flex flex-wrap gap-2">
        <ButtonLink href={`/doctor/patients/${i.patient_id}`} variant="ghost" className="bleed-start mr-auto">
          Patient record
        </ButtonLink>
        <PrintButton variant="soft">
          <Printer size={18} />
          Print
        </PrintButton>
        {i.status === "ISSUED" && i.paid_paisa > 0 && (
          <Sheet trigger="Refund" title="Record a refund" close="Close">
            <PaymentForm id={id} kind="REFUND" max={i.paid_paisa} />
          </Sheet>
        )}
        {i.status === "ISSUED" && due > 0 && (
          <Sheet variant="primary" trigger="Take payment" title="Take payment" close="Close">
            <PaymentForm id={id} kind="PAYMENT" max={due} />
          </Sheet>
        )}
        {i.status === "DRAFT" && (
          <ActionForm action={issue}>
            <Hidden id={id} />
            <Submit>Issue bill</Submit>
          </ActionForm>
        )}
      </div>
      <InvoiceSheet invoice={i} lines={lines} payments={payments} t={en} lang="en" />
      {i.status !== "VOID" && i.paid_paisa === 0 && (
        <Card title="Void this bill" className="no-print">
          <ActionForm action={voidBill} className="flex flex-wrap items-end gap-3">
            <Hidden id={id} />
            <div className="min-w-56 flex-1">
              <Field label="Reason" name="reason" required minLength={3} maxLength={300} />
            </div>
            <HoldSubmit hint="Keep holding">Hold to void</HoldSubmit>
          </ActionForm>
        </Card>
      )}
    </div>
  );
}
