import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "runeicons-react";
import { memberships, packages } from "@/lib/clinic/memberships";
import { withActor } from "@/lib/db";
import { fmtDate, npr, today } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { Avatar, Badge, Card, Empty, Page } from "@/ui/core";
import { ActionForm, Hidden, HoldSubmit, RequestKey, Submit, Tick } from "@/ui/form";
import { Sheet } from "@/ui/interactive";
import { redeemBenefit, showPackage, stopPackage } from "../money";
import { PackageForm } from "./package-form";

export const metadata = { title: "Packages" };

export default async function Packages() {
  const { actor, features } = await requireStaff();
  if (!features.memberships) notFound();
  const d = await withActor(actor, async (q) => ({ packages: await packages(q), members: await memberships(q) }));
  const live = d.members.filter((m) => m.status === "ACTIVE" && m.ends_on > today());
  return (
    <Page
      title="Packages"
      action={
        <Sheet
          variant="primary"
          trigger={
            <>
              <Plus size={20} />
              New package
            </>
          }
          title="New package"
          close="Close"
        >
          <PackageForm />
        </Sheet>
      }
    >
      <Card title={`Members (${live.length})`}>
        {live.length ? (
          <ul className="rows">
            {live.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3">
                <Avatar seed={m.patient_id} size={40} />
                <span className="min-w-40 flex-1">
                  <Link href={`/doctor/patients/${m.patient_id}`} className="font-medium hover:underline">
                    {m.patient_name}
                  </Link>
                  <span className="block text-ink2">
                    {m.name_en}, until {fmtDate(m.ends_on)}
                  </span>
                </span>
                <Sheet size="sm" trigger="Use a benefit" title={`${m.patient_name}: ${m.name_en}`} close="Close">
                  <ul className="rows">
                    {m.benefits.map((b) => (
                      <li key={b.id} className="flex items-center justify-between gap-3">
                        <span>
                          <span className="block font-medium">{b.name_en}</span>
                          <span className="text-ink2">
                            {b.uses === null ? `Used ${b.used} times` : `${b.uses - b.used} of ${b.uses} left`}
                          </span>
                        </span>
                        <ActionForm action={redeemBenefit}>
                          <Hidden membership={m.id} benefit={b.id} />
                          <RequestKey />
                          <Submit variant="soft" size="sm" disabled={b.uses !== null && b.used >= b.uses}>
                            Use one
                          </Submit>
                        </ActionForm>
                      </li>
                    ))}
                  </ul>
                  <ActionForm action={stopPackage} className="mt-6 border-t border-line pt-5">
                    <Hidden id={m.id} />
                    <HoldSubmit hint="Keep holding">Hold to end this package</HoldSubmit>
                  </ActionForm>
                </Sheet>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No active members">Open a patient to start a package for them.</Empty>
        )}
      </Card>
      {d.packages.length > 0 && (
        <Card title="Packages you offer">
          <ul className="rows">
            {d.packages.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-4">
                <span className="min-w-48 flex-1">
                  <span className="block font-semibold">{p.name_en}</span>
                  <span className="text-ink2">
                    {npr(p.price_paisa)}, {p.months} months.{" "}
                    {p.benefits.map((b) => `${b.name_en}${b.uses ? ` x${b.uses}` : ""}`).join(", ")}
                  </span>
                </span>
                <Badge tone={p.active ? "good" : undefined}>
                  {p.active ? (p.is_public ? "On website" : "Clinic only") : "Not offered"}
                </Badge>
                <Sheet size="sm" variant="ghost" trigger="Change" title={p.name_en} close="Close">
                  <ActionForm action={showPackage} className="grid gap-3">
                    <Hidden id={p.id} />
                    <Tick name="active" label="Offer this package" defaultChecked={p.active} />
                    <Tick name="is_public" label="Show on the public website" defaultChecked={p.is_public} />
                    <Submit>Save</Submit>
                  </ActionForm>
                </Sheet>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Page>
  );
}
