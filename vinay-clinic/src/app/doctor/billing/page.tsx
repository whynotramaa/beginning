import Link from "next/link";
import { listInvoices, paymentState } from "@/lib/clinic/billing";
import { withActor } from "@/lib/db";
import { fmtDate, npr } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { en } from "@/messages/en";
import { ButtonLink, Card, Empty, Page } from "@/ui/core";
import { PaymentBadge } from "@/ui/invoice";

export const metadata = { title: "Billing" };
const VIEWS = [
  ["", "All"],
  ["open", "To collect"],
  ["draft", "Drafts"],
] as const;

export default async function Billing({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const [{ actor }, { show = "" }] = await Promise.all([requireStaff(), searchParams]);
  const all = await withActor(actor, (q) => listInvoices(q));
  const list = all.filter((i) =>
    show === "draft" ? i.status === "DRAFT" : show !== "open" || ["UNPAID", "PARTIALLY_PAID"].includes(paymentState(i)),
  );
  return (
    <Page
      title="Billing"
      lead="Open a patient to make a new bill."
      action={<ButtonLink href="/doctor/patients">Find a patient</ButtonLink>}
    >
      <nav className="seg justify-self-start" aria-label="Show">
        {VIEWS.map(([v, label]) => (
          <Link key={v} href={`/doctor/billing?show=${v}`} aria-current={v === show ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>
      <Card>
        {list.length ? (
          <ul className="rows">
            {list.map((i) => (
              <li key={i.id}>
                <Link href={`/doctor/billing/${i.id}`} className="flex flex-wrap items-center gap-4">
                  <span className="num w-16 font-medium">{i.number}</span>
                  <span className="min-w-32 flex-1">
                    <span className="block font-medium">{i.patient_name}</span>
                    <span className="text-label text-ink3">{fmtDate(i.created_at)}</span>
                  </span>
                  <PaymentBadge invoice={i} t={en.bills} />
                  <span className="num min-w-20 text-right font-medium">{npr(i.total_paisa)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="Nothing here" />
        )}
      </Card>
    </Page>
  );
}
