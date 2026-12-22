import Link from "next/link";
import { notFound } from "next/navigation";
import { TriangleAlert } from "runeicons-react";
import { z } from "zod";
import { chartSchema, toReleased, type Item } from "@/lib/clinic/chart";
import type { Encounter } from "@/lib/clinic/encounters";
import { withActor } from "@/lib/db";
import { ageFrom, fmtDate } from "@/lib/format";
import { clinicInfo } from "@/lib/public";
import { requireStaff } from "@/lib/session";
import { en } from "@/messages/en";
import { ne } from "@/messages/ne";
import { Alert, Avatar, Badge, Card, Facts } from "@/ui/core";
import { ActionForm, Field, Hidden, Submit } from "@/ui/form";
import { Sheet } from "@/ui/interactive";
import { RecordSheet } from "@/ui/record";
import { reopen, share } from "../actions";
import { Editor, type Template } from "./editor";
import type { Catalog } from "./medicines";

export const metadata = { title: "Consultation" };
type Row = Encounter & {
  full_name: string;
  code: number;
  dob: string | null;
  sex: string;
  language: string;
  doctor_name: string;
  allergy_status: string | null;
  allergies: string | null;
  conditions: string | null;
  taking: string | null;
};
type Intake = Record<
  "complaint" | "symptoms" | "duration" | "conditions" | "allergies" | "medicines" | "notes",
  string
>;

export default async function Consultation({ params }: { params: Promise<{ id: string }> }) {
  const [{ actor }, { profile }, { id }] = await Promise.all([requireStaff(), clinicInfo(), params]);
  if (!z.uuid().safeParse(id).success) notFound();
  const d = await withActor(actor, async (q) => {
    const [e] =
      await q<Row>`select e.*, p.full_name, p.code, p.dob, p.sex, coalesce(u.language, p.language) as language, d.name as doctor_name, h.allergy_status, h.allergies, h.conditions, h.medicines as taking
      from encounters e join patients p on p.id = e.patient_id join "user" d on d.id = e.doctor_id left join patient_history h on h.patient_id = p.id
      left join patient_links l on l.patient_id = p.id and l.relation = 'self' and l.revoked_at is null left join "user" u on u.id = l.user_id where e.id = ${id}`;
    if (!e) notFound();
    return {
      e,
      intake: (
        await q<Intake>`select i.* from intakes i join queue_entries n on n.appointment_id = i.appointment_id where n.id = ${e.queue_entry_id}`
      )[0],
      past: await q<{
        id: string;
        created_at: Date;
        diagnosis: string;
        items: Item[];
      }>`select id, created_at, coalesce(nullif(chart->>'confirmed', ''), chart->>'complaint') diagnosis, chart->'items' items
        from encounters where patient_id = ${e.patient_id} and id <> ${id} and status = 'FINALIZED' order by created_at desc limit 10`,
      medicines: await q<Catalog>`select name, formulation, strength, unit from medicines where active order by name`,
      templates: await q<Template>`select * from templates where active order by name`,
      released: await q<{
        revision: number;
        released_at: Date;
      }>`select revision, released_at from released_records where encounter_id = ${id} order by revision desc`,
    };
  });
  const { e } = d;
  const chart = chartSchema.parse(e.chart);
  const age = ageFrom(e.dob);
  const header = (
    <header className="flex flex-wrap items-center gap-4">
      <Avatar seed={e.patient_id} size={56} />
      <div className="min-w-48 flex-1">
        <h1 className="text-title">
          <Link href={`/doctor/patients/${e.patient_id}`} className="hover:underline">
            {e.full_name}
          </Link>
        </h1>
        <p className="text-ink2">
          #{e.code}
          {age !== null && `, ${age} years`}, {fmtDate(e.created_at)}
        </p>
      </div>
      <Badge tone={e.status === "DRAFT" ? "warn" : "good"}>
        {e.status === "DRAFT"
          ? e.revision
            ? `Correcting version ${e.revision}`
            : "Draft"
          : `Final, version ${e.revision}`}
      </Badge>
    </header>
  );
  const allergy =
    e.allergy_status === "known" ? (
      <Alert tone="live" icon={<TriangleAlert size={20} />} title={`Allergies: ${e.allergies}`} />
    ) : (
      e.allergy_status !== "none" && (
        <Alert tone="warn" icon={<TriangleAlert size={20} />} title="Allergies have not been checked" />
      )
    );
  const past = d.past.length > 0 && (
    <Card title="Earlier visits">
      <ul className="rows">
        {d.past.map((p) => (
          <li key={p.id}>
            <Link href={`/doctor/consultations/${p.id}`} className="block hover:underline">
              {p.diagnosis}
              <span className="block text-label text-ink3">
                {fmtDate(p.created_at)}
                {p.items.length > 0 && `. ${p.items.map((i) => i.name).join(", ")}`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );

  if (e.status === "DRAFT") {
    const own =
      d.intake &&
      (Object.entries(d.intake) as [string, string][])
        .filter(([k, v]) => v && k in en.intake)
        .map(([k, v]) => [en.intake[k as "notes"], v] as [string, string]);
    const known = (
      [
        ["Conditions", e.conditions],
        ["Taking now", e.taking],
      ] as [string, string | null][]
    ).filter(([, v]) => v) as [string, string][];
    return (
      <div className="grid gap-5 max-xl:pb-24">
        {header}
        {allergy}
        <Editor
          id={id}
          version={e.version}
          chart={chart}
          notes={e.private_notes}
          medicines={d.medicines}
          templates={d.templates}
          lastItems={d.past.find((p) => p.items.length)?.items ?? []}
          language={e.language}
          aside={
            <>
              {own && own.length > 0 && (
                <Card title="In the patient's words">
                  <Facts items={own} />
                </Card>
              )}
              {known.length > 0 && (
                <Card title="Known history">
                  <Facts items={known} />
                </Card>
              )}
              {past}
            </>
          }
        />
      </div>
    );
  }
  const shared = d.released[0]?.revision === e.revision;
  const lang = e.language === "ne" ? "ne" : "en";
  const facts = (
    [
      ["Chief complaint", chart.complaint],
      ["Symptoms", chart.symptoms],
      ["History", chart.history],
      ["Findings", chart.findings],
      ["Provisional diagnosis", chart.provisional],
      ["Confirmed diagnosis", chart.confirmed],
      ["Goals", chart.objectives],
      ["Observations", chart.ayurveda.observations],
      ["Private notes", e.private_notes],
    ] as [string, string][]
  ).filter(([, v]) => v);
  return (
    <div className="grid gap-5">
      {header}
      {allergy}
      <Alert
        tone={shared ? "good" : "warn"}
        title={shared ? `The patient can read version ${e.revision}` : "The patient cannot see this yet"}
      >
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!shared && (
            <ActionForm action={share}>
              <Hidden id={id} />
              <Submit>Share with patient</Submit>
            </ActionForm>
          )}
          <Sheet trigger="Correct this record" title="Correct this record" close="Close">
            <ActionForm action={reopen} quiet className="grid gap-5">
              <Hidden id={id} />
              <p className="text-ink2">
                Version {e.revision} is kept. The patient sees your reason with the corrected version.
              </p>
              <Field label="Reason" name="reason" required minLength={5} maxLength={500} />
              <Submit>Open for editing</Submit>
            </ActionForm>
          </Sheet>
        </div>
      </Alert>
      <div className="grid items-start gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="grid gap-3">
          <h2 className="text-heading">{shared ? "What the patient reads" : "Preview for the patient"}</h2>
          <RecordSheet
            record={{
              encounter_id: id,
              revision: e.revision,
              patient_id: e.patient_id,
              visit_date: e.created_at,
              doctor_name: e.doctor_name,
              content: toReleased(chart),
              amendment_reason: e.amendment_reason,
              released_at: d.released[0]?.released_at ?? new Date(),
              full_name: e.full_name,
              code: e.code,
              dob: e.dob,
              sex: e.sex,
            }}
            profile={profile}
            t={lang === "ne" ? ne : en}
            lang={lang}
          />
        </div>
        <div className="grid gap-4">
          <Card title="Clinical record" action={<Badge>Only you</Badge>}>
            <Facts items={facts} />
          </Card>
          {past}
        </div>
      </div>
    </div>
  );
}
