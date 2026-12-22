import Link from "next/link";
import { notFound } from "next/navigation";
import { TriangleAlert } from "runeicons-react";
import { z } from "zod";
import { doseHistory } from "@/lib/clinic/adherence";
import { listInvoices } from "@/lib/clinic/billing";
import { listAppointments, type Service } from "@/lib/clinic/booking";
import { audit } from "@/lib/clinic/common";
import { documents } from "@/lib/clinic/documents";
import { memberships, packages } from "@/lib/clinic/memberships";
import { plans, type Therapy } from "@/lib/clinic/panchakarma";
import type { Patient } from "@/lib/clinic/patients";
import { withActor } from "@/lib/db";
import { ageFrom, fmtDate, fmtTime, npr } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { en } from "@/messages/en";
import { Alert, Avatar, Badge, ButtonLink, Card, Facts } from "@/ui/core";
import { DocumentLink } from "@/ui/document-link";
import { ActionForm, Area, Hidden, HoldSubmit, Select, Submit } from "@/ui/form";
import { Sheet } from "@/ui/interactive";
import { PaymentBadge } from "@/ui/invoice";
import { PersonFields } from "@/ui/person-fields";
import { Upload } from "@/ui/upload";
import { InvoiceForm } from "../../billing/invoice-form";
import { bookFor, giveToken } from "../../daily";
import { StartPackage } from "../../packages/start-package";
import { StartPlan } from "../../panchakarma/start-plan";
import { editPatient, reviewDocument, saveHistory } from "../actions";
import { BookFor } from "./book-for";
import { ClaimCode } from "./claim-code";

export const metadata = { title: "Patient" };
type History = Record<
  "allergy_status" | "allergies" | "conditions" | "surgeries" | "medicines" | "family" | "lifestyle",
  string
>;
const HISTORY = [
  ["allergies", "Allergies"],
  ["conditions", "Conditions"],
  ["surgeries", "Surgeries"],
  ["medicines", "Current medicines"],
  ["family", "Family history"],
  ["lifestyle", "Lifestyle"],
] as const;

export default async function PatientPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ actor, features }, { id }] = await Promise.all([requireStaff(), params]);
  if (!z.uuid().safeParse(id).success) notFound();
  const d = await withActor(actor, async (q) => ({
    patient: (await q<Patient>`select * from patients where id = ${id}`)[0],
    history: (await q<History>`select * from patient_history where patient_id = ${id}`)[0],
    encounters: await q<{
      id: string;
      created_at: Date;
      status: string;
      complaint: string;
      confirmed: string;
    }>`select id, created_at, status, chart->>'complaint' complaint, chart->>'confirmed' confirmed from encounters where patient_id = ${id} order by created_at desc limit 50`,
    visits: await listAppointments(q, { patientId: id, from: new Date(), status: "BOOKED" }),
    queued:
      (
        await q`select 1 from queue_entries where patient_id = ${id} and day = (now() at time zone 'Asia/Kathmandu')::date and status in ('WAITING', 'CALLED', 'IN_CONSULTATION', 'SKIPPED')`
      ).length > 0,
    services: await q<Service>`select * from services where active order by created_at`,
    invoices: await listInvoices(q, { patientId: id }),
    doses: await doseHistory(q, id),
    documents: features.documents ? await documents(q, id) : [],
    plans: features.panchakarma ? await plans(q, id) : [],
    therapies: features.panchakarma ? await q<Therapy>`select * from therapies where active order by name` : [],
    members: features.memberships ? await memberships(q, id) : [],
    packages: features.memberships ? (await packages(q)).filter((p) => p.active) : [],
    viewed: await audit(q, actor, "patient.view", "patient", id),
  }));
  if (!d.patient) notFound();
  const p = d.patient,
    h = d.history;
  const age = ageFrom(p.dob);
  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-center gap-4">
        <Avatar seed={p.id} size={72} />
        <div className="min-w-48 flex-1">
          <h1 className="text-title">{p.full_name}</h1>
          <p className="text-ink2">
            #{p.code}
            {age !== null && `, ${age} years`}
            {p.sex !== "unspecified" && `, ${p.sex}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {features.messaging && <ButtonLink href={`/doctor/messages/${id}`}>Message</ButtonLink>}
          <BookFor
            patient={id}
            services={d.services.map((s) => [s.id, `${s.name_en}, ${s.duration_minutes} min`])}
            action={bookFor}
          />
          {d.queued ? (
            <ButtonLink href="/doctor/queue">In today&apos;s queue</ButtonLink>
          ) : (
            <ActionForm action={giveToken}>
              <Hidden patient={id} />
              <Submit>Give a token</Submit>
            </ActionForm>
          )}
        </div>
      </header>
      {(!h || h.allergy_status === "unassessed") && (
        <Alert tone="warn" icon={<TriangleAlert size={18} />} title="Allergies have not been checked" />
      )}
      {h?.allergy_status === "known" && (
        <Alert tone="live" icon={<TriangleAlert size={18} />} title={`Allergies: ${h.allergies}`} />
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="grid min-w-0 gap-4">
          <Card title="Consultations">
            {d.encounters.length ? (
              <ul className="rows">
                {d.encounters.map((e) => (
                  <li key={e.id}>
                    <Link href={`/doctor/consultations/${e.id}`} className="flex items-center gap-4">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">
                          {e.confirmed || e.complaint || "No complaint recorded"}
                        </span>
                        <span className="text-ink2">{fmtDate(e.created_at)}</span>
                      </span>
                      <Badge tone={e.status === "DRAFT" ? "warn" : "good"}>
                        {e.status === "DRAFT" ? "Draft" : "Final"}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink2">No consultations yet.</p>
            )}
          </Card>
          <Card title="Medical history">
            <ActionForm action={saveHistory} className="grid gap-5 sm:grid-cols-2">
              <Hidden id={id} />
              <Select
                wide
                label="Allergies checked?"
                name="allergy_status"
                defaultValue={h?.allergy_status ?? "unassessed"}
                options={[
                  ["unassessed", "Not checked"],
                  ["none", "None known"],
                  ["known", "Has allergies"],
                ]}
              />
              {HISTORY.map(([k, label]) => (
                <Area key={k} wide={false} label={label} name={k} defaultValue={h?.[k]} />
              ))}
              <div className="sm:col-span-full">
                <Submit variant="soft">Save history</Submit>
              </div>
            </ActionForm>
          </Card>
          {features.documents && (
            <Card title="Reports">
              <div className="grid gap-5">
                <Upload patient={id} t={en.documents} />
                {d.documents.length > 0 && (
                  <ul className="rows">
                    {d.documents.map((x) => (
                      <li key={x.id} className="flex flex-wrap items-center gap-3">
                        <DocumentLink
                          id={x.id}
                          name={x.filename}
                          detail={`${fmtDate(x.created_at)}${x.scan_status === "UNSCANNED" ? ", not virus scanned" : ""}`}
                        />
                        {x.status === "RECEIVED" ? (
                          <>
                            <ActionForm action={reviewDocument}>
                              <Hidden id={x.id} status="ACCEPTED" />
                              <Submit variant="soft" size="sm">
                                Add to record
                              </Submit>
                            </ActionForm>
                            <ActionForm action={reviewDocument}>
                              <Hidden id={x.id} status="WITHDRAWN" />
                              <HoldSubmit size="sm" hint="Keep holding">
                                Hold to remove
                              </HoldSubmit>
                            </ActionForm>
                          </>
                        ) : (
                          <Badge tone="good">In record</Badge>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>
          )}
        </div>
        <div className="grid min-w-0 gap-4">
          <Card
            title="Details"
            action={
              <Sheet size="sm" variant="ghost" trigger="Edit" title="Edit details" close="Close">
                <ActionForm action={editPatient} className="grid gap-5">
                  <Hidden id={id} />
                  <PersonFields t={en.person} value={p} />
                  <Submit>Save</Submit>
                </ActionForm>
              </Sheet>
            }
          >
            <Facts
              items={[
                [
                  "Phone",
                  p.phone ? (
                    <a key="p" className="underline" href={`tel:${p.phone}`}>
                      {p.phone}
                    </a>
                  ) : (
                    "None"
                  ),
                ],
                ["Born", p.dob ? fmtDate(p.dob) : "Not recorded"],
                ["Address", p.address || "Not recorded"],
                ["Emergency contact", p.emergency_contact || "Not recorded"],
              ]}
            />
            <div className="mt-5 border-t border-line pt-5">
              <ClaimCode patient={id} />
            </div>
          </Card>
          {d.visits.length > 0 && (
            <Card title="Upcoming visits">
              <ul className="rows">
                {d.visits.map((v) => (
                  <li key={v.id}>
                    <span className="num font-medium">
                      {fmtDate(v.starts_at)}, {fmtTime(v.starts_at)}
                    </span>
                    <span className="block text-ink2">{v.name_en}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {d.doses.length > 0 && (
            <Card title="Doses marked by patient">
              <ul className="rows">
                {d.doses.slice(0, 7).map((x) => (
                  <li key={x.day} className="flex justify-between">
                    <span>{fmtDate(x.day)}</span>
                    <span className="num">
                      {x.taken} taken{x.missed > 0 && `, ${x.missed} missed`}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card
            title="Bills"
            action={
              <Sheet size="sm" trigger="New bill" title="New bill" close="Close">
                <InvoiceForm patient={id} />
              </Sheet>
            }
          >
            {d.invoices.length ? (
              <ul className="rows">
                {d.invoices.slice(0, 8).map((i) => (
                  <li key={i.id}>
                    <Link href={`/doctor/billing/${i.id}`} className="flex items-center justify-between gap-3">
                      <span className="num mr-auto">{i.number}</span>
                      <PaymentBadge invoice={i} t={en.bills} />
                      <span className="num min-w-20 text-right font-medium">{npr(i.total_paisa)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink2">No bills yet.</p>
            )}
          </Card>
          {features.panchakarma && (
            <Card title="Therapy" action={<StartPlan patient={id} therapies={d.therapies} />}>
              {d.plans.length ? (
                <ul className="rows">
                  {d.plans.map((x) => (
                    <li key={x.id}>
                      <Link href="/doctor/panchakarma" className="flex justify-between gap-3">
                        <span>{x.therapy}</span>
                        <span className="num">
                          {x.completed} of {x.sessions} done
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink2">No therapy plan.</p>
              )}
            </Card>
          )}
          {features.memberships && (
            <Card title="Packages" action={<StartPackage patient={id} packages={d.packages} />}>
              {d.members.length ? (
                <ul className="rows">
                  {d.members.map((m) => (
                    <li key={m.id}>
                      <Link href="/doctor/packages" className="flex justify-between gap-3">
                        <span>{m.name_en}</span>
                        <span>{m.status === "ACTIVE" ? `Until ${fmtDate(m.ends_on)}` : "Cancelled"}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink2">No package.</p>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
