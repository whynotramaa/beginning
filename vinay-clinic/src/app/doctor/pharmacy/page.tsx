import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "runeicons-react";
import { ADJUSTMENTS, batches, dispensingQueue, movements, stockAlerts } from "@/lib/clinic/pharmacy";
import { withActor } from "@/lib/db";
import { addDays, fmtDate, fmtDateTime, npr, today } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { Avatar, Badge, Card, Empty, Page } from "@/ui/core";
import { ActionForm, Field, Hidden, HoldSubmit, Select, Submit } from "@/ui/form";
import { Sheet } from "@/ui/interactive";
import { doseText } from "@/ui/medicine";
import { changeStock, giveMedicine, receiveStock, skipMedicine } from "../stock";

export const metadata = { title: "Pharmacy" };
const KIND: Record<string, string> = {
  PURCHASE: "Received",
  DISPENSE: "Given to patient",
  RETURN: "Returned to shelf",
  ADJUST: "Count corrected",
  EXPIRED: "Expired",
  DAMAGED: "Damaged",
};

export default async function Pharmacy() {
  const { actor, features } = await requireStaff();
  if (!features.pharmacy) notFound();
  const d = await withActor(actor, async (q) => ({
    requests: await dispensingQueue(q),
    batches: await batches(q),
    alerts: await stockAlerts(q),
    moves: await movements(q),
    medicines: await q<{
      id: string;
      name: string;
      strength: string;
    }>`select id, name, strength from medicines where active order by lower(name)`,
  }));
  const usable = d.batches.filter((b) => b.expires_on > today());
  return (
    <Page
      title="Pharmacy"
      action={
        d.medicines.length > 0 && (
          <Sheet
            variant="primary"
            trigger={
              <>
                <Plus size={20} />
                Receive stock
              </>
            }
            title="Receive stock"
            close="Close"
          >
            <ActionForm action={receiveStock} reset className="grid gap-5 sm:grid-cols-2">
              <Select
                wide
                label="Medicine"
                name="medicine"
                options={d.medicines.map((m) => [m.id, `${m.name} ${m.strength}`])}
              />
              <Field label="Batch number" name="batch_no" required />
              <Field label="Quantity" name="quantity" type="number" min={1} required />
              <Field label="Bought on" name="purchased_on" type="date" defaultValue={today()} required />
              <Field label="Expires on" name="expires_on" type="date" min={addDays(today(), 1)} required />
              <Field label="Cost each (NPR)" name="cost" inputMode="decimal" defaultValue="0" required />
              <Field label="Sale price each (NPR)" name="price" inputMode="decimal" required />
              <Field wide label="Shelf" hint="Optional" name="location" />
              <div className="sm:col-span-full">
                <Submit>Add stock</Submit>
              </div>
            </ActionForm>
          </Sheet>
        )
      }
    >
      <Card title={`Waiting for medicine (${d.requests.length})`}>
        {d.requests.length ? (
          <ul className="rows">
            {d.requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3">
                <Avatar seed={r.patient_id} size={40} />
                <span className="min-w-48 flex-1">
                  <span className="font-semibold">{r.patient_name}</span>
                  <span className="block text-ink2">{r.items.map((i) => i.name).join(", ")}</span>
                </span>
                <Sheet trigger="Give medicine" title={`Medicine for ${r.patient_name}`} close="Close">
                  <ActionForm action={giveMedicine} quiet className="grid gap-5">
                    <Hidden id={r.id} />
                    {r.items.map((i, n) => {
                      const match = usable.filter((b) => b.medicine.toLowerCase() === i.name.toLowerCase());
                      return (
                        <div key={n} className="grid gap-3 border-b border-line pb-5">
                          <p>
                            <span className="font-semibold">{i.name}</span> {i.strength}
                            <span className="block text-ink2">
                              {doseText(i)}, {i.days} days{i.quantity && `. Give ${i.quantity}`}
                            </span>
                          </p>
                          <div className="grid grid-cols-[1fr_96px] gap-3">
                            <Select
                              label="Batch, earliest expiry first"
                              name="batch"
                              defaultValue={match[0]?.id ?? ""}
                              options={[
                                ["", "Do not give"],
                                ...[...match, ...usable.filter((b) => !match.includes(b))].map(
                                  (b) => [b.id, `${b.medicine} ${b.batch_no}, ${b.quantity} left`] as const,
                                ),
                              ]}
                            />
                            <Field
                              label="Quantity"
                              name="quantity"
                              type="number"
                              min={1}
                              defaultValue={Number.parseInt(i.quantity) || 1}
                            />
                          </div>
                        </div>
                      );
                    })}
                    <Field
                      label="Reason for a substitute"
                      hint="Needed only if you give a different medicine"
                      name="substitution"
                      maxLength={500}
                    />
                    <Submit>Give and create bill</Submit>
                  </ActionForm>
                  <ActionForm action={skipMedicine} className="mt-4">
                    <Hidden id={r.id} />
                    <HoldSubmit hint="Keep holding">Hold to dismiss</HoldSubmit>
                  </ActionForm>
                </Sheet>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="Nobody is waiting for medicine" />
        )}
      </Card>
      {d.alerts.length > 0 && (
        <Card title="Needs attention">
          <ul className="rows">
            {d.alerts.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-2">
                <span className="mr-auto font-medium">{a.name}</span>
                {a.usable < a.reorder_level && (
                  <Badge tone="warn">{`${a.usable} left, reorder at ${a.reorder_level}`}</Badge>
                )}
                {a.expired > 0 && <Badge tone="live">{a.expired} expired</Badge>}
                {a.soon > 0 && <Badge tone="warn">{a.soon} expire within 60 days</Badge>}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card title="On the shelf">
        {d.batches.length ? (
          <ul className="rows">
            {d.batches.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-4">
                <span className="min-w-48 flex-1">
                  <span className="font-semibold">{b.medicine}</span> {b.strength}
                  <span className="block text-ink2">
                    Batch {b.batch_no}, expires {fmtDate(b.expires_on)}
                    {b.location && `, ${b.location}`}
                  </span>
                </span>
                {b.expires_on <= today() && <Badge tone="live">Expired</Badge>}
                <span className="num text-heading font-semibold">{b.quantity}</span>
                <span className="num w-24 text-right text-ink2">{npr(b.price_paisa)}</span>
                <Sheet
                  size="sm"
                  variant="ghost"
                  trigger="Adjust"
                  title={`${b.medicine}, batch ${b.batch_no}`}
                  close="Close"
                >
                  <ActionForm action={changeStock} className="grid gap-5">
                    <Hidden id={b.id} />
                    <Select label="What happened" name="kind" options={ADJUSTMENTS.map((k) => [k, KIND[k]!])} />
                    <Field
                      label="Quantity"
                      hint="For a count correction, use a minus sign to take away"
                      name="amount"
                      type="number"
                      required
                    />
                    <Field label="Reason" name="note" required minLength={3} maxLength={300} />
                    <Submit>Save</Submit>
                  </ActionForm>
                </Sheet>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No stock yet">
            {d.medicines.length ? (
              "Receive your first batch."
            ) : (
              <Link className="underline" href="/doctor/medicines">
                Add medicines first.
              </Link>
            )}
          </Empty>
        )}
      </Card>
      {d.moves.length > 0 && (
        <Card title="Stock history">
          <ul className="rows">
            {d.moves.map((m) => (
              <li key={m.id} className="flex items-center gap-4">
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{m.medicine}</span> <span className="text-ink3">{m.batch_no}</span>
                  <span className="block text-label text-ink2">
                    {KIND[m.kind]}
                    {m.note && `. ${m.note}`}. {fmtDateTime(m.at)}
                  </span>
                </span>
                <span className={`num font-semibold ${m.delta < 0 ? "text-live" : "text-good"}`}>
                  {m.delta > 0 && "+"}
                  {m.delta}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Page>
  );
}
