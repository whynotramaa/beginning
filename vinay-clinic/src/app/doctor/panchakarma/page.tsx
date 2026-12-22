import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus } from "runeicons-react";
import { dayRange, plans, resources, sessions, type Resource, type Therapy } from "@/lib/clinic/panchakarma";
import { withActor } from "@/lib/db";
import { addDays, fmtDate, fmtTime, npr, today } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { Avatar, Badge, ButtonLink, Card, Empty, Page } from "@/ui/core";
import { ActionForm, Area, Field, Hidden, HoldSubmit, Select, Submit, Tick } from "@/ui/form";
import { Sheet } from "@/ui/interactive";
import { addResource, blockResource, changeSession, planSession, saveResource, saveTherapy } from "../stock";

export const metadata = { title: "Panchakarma" };

const TherapyForm = ({ value: t }: { value?: Therapy }) => (
  <ActionForm action={saveTherapy} reset={!t} className="grid gap-5 sm:grid-cols-2">
    <Hidden id={t?.id} />
    <Field wide label="Name" name="name" required defaultValue={t?.name} />
    <Field
      label="Minutes"
      name="duration"
      type="number"
      min={10}
      max={480}
      required
      defaultValue={t?.duration_minutes ?? 60}
    />
    <Field
      label="Price per session (NPR)"
      name="price"
      inputMode="decimal"
      required
      defaultValue={t ? t.price_paisa / 100 : "0"}
    />
    <Area label="Description" name="description" maxLength={1000} defaultValue={t?.description} />
    <Area
      label="How the patient prepares, in English"
      name="preparation_en"
      maxLength={1000}
      defaultValue={t?.preparation_en}
    />
    <Area
      label="How the patient prepares, in Nepali"
      lang="ne"
      name="preparation_ne"
      maxLength={1000}
      defaultValue={t?.preparation_ne}
    />
    <Area label="What the room needs" name="requirements" maxLength={1000} defaultValue={t?.requirements} />
    {t && <Tick label="Offer this therapy" name="active" defaultChecked={t.active} />}
    <div className="sm:col-span-full">
      <Submit>Save</Submit>
    </div>
  </ActionForm>
);

const ResourceRow = ({ item: r, therapies }: { item: Resource; therapies: Therapy[] }) => (
  <li className="flex items-center gap-3">
    <span className="flex-1">
      <span className="font-medium">{r.name}</span>
      <span className="block text-label text-ink3">
        {r.kind === "room"
          ? "Room"
          : therapies
              .filter((t) => r.therapies.includes(t.id))
              .map((t) => t.name)
              .join(", ") || "No therapies chosen"}
      </span>
    </span>
    {!r.active && <Badge>Not in use</Badge>}
    <Sheet size="sm" variant="ghost" trigger="Change" title={r.name} close="Close">
      <ActionForm action={saveResource} className="grid gap-3">
        <Hidden id={r.id} />
        <Tick label="In use" name="active" defaultChecked={r.active} />
        {r.kind === "therapist" &&
          therapies.map((t) => (
            <Tick
              key={t.id}
              label={`Gives ${t.name}`}
              name="therapy"
              value={t.id}
              defaultChecked={r.therapies.includes(t.id)}
            />
          ))}
        <Submit>Save</Submit>
      </ActionForm>
      <ActionForm action={blockResource} reset className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-3">
        <Hidden id={r.id} />
        <h3 className="text-heading sm:col-span-full">Mark unavailable</h3>
        <Field label="Day" name="day" type="date" min={today()} required />
        <Field label="From" name="from" type="time" required />
        <Field label="To" name="to" type="time" required />
        <Field wide label="Reason" hint="Optional" name="reason" maxLength={200} />
        <Submit variant="soft">Block time</Submit>
      </ActionForm>
    </Sheet>
  </li>
);

export default async function Panchakarma({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const [{ actor, features }, query] = await Promise.all([requireStaff(), searchParams]);
  if (!features.panchakarma) notFound();
  const day =
    /^\d{4}-\d{2}-\d{2}$/.test(query.day ?? "") && !Number.isNaN(Date.parse(query.day!)) ? query.day! : today();
  const d = await withActor(actor, async (q) => ({
    plans: await plans(q),
    sessions: await sessions(q, dayRange(day)),
    resources: await resources(q),
    therapies: await q<Therapy>`select * from therapies order by active desc, name`,
  }));
  const open = d.plans.filter((p) => p.completed < p.sessions && p.valid_until >= today());
  const rooms = d.resources.filter((r) => r.kind === "room" && r.active);
  return (
    <Page title="Panchakarma" lead="Open a patient to start a new plan.">
      <Card
        title={fmtDate(day)}
        action={
          <div className="flex gap-1">
            <ButtonLink icon variant="ghost" href={`?day=${addDays(day, -1)}`} aria-label="Previous day">
              <ChevronLeft size={18} />
            </ButtonLink>
            <ButtonLink
              icon
              variant="ghost"
              className="bleed-end"
              href={`?day=${addDays(day, 1)}`}
              aria-label="Next day"
            >
              <ChevronRight size={18} />
            </ButtonLink>
          </div>
        }
      >
        {d.sessions.length ? (
          <ul className="rows">
            {d.sessions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3">
                <span className="num w-20 font-medium">{fmtTime(s.starts_at)}</span>
                <span className="min-w-44 flex-1">
                  <span className="font-medium">{s.patient_name}</span>
                  <span className="block text-ink2">
                    {s.therapy}. {s.room}, {s.therapist}
                  </span>
                </span>
                {s.status === "COMPLETED" ? (
                  <Badge tone="good">Done</Badge>
                ) : (
                  <>
                    <ActionForm action={changeSession}>
                      <Hidden id={s.id} to="prepared" />
                      <Submit size="sm" variant={s.prepared ? "ghost" : "soft"}>
                        {s.prepared ? "Room ready" : "Mark room ready"}
                      </Submit>
                    </ActionForm>
                    {s.starts_at <= new Date() && (
                      <ActionForm action={changeSession}>
                        <Hidden id={s.id} to="COMPLETED" />
                        <Submit size="sm">Done</Submit>
                      </ActionForm>
                    )}
                    <ActionForm action={changeSession}>
                      <Hidden id={s.id} to="CANCELLED" />
                      <HoldSubmit variant="ghost" size="sm" hint="Keep holding">
                        Hold to cancel
                      </HoldSubmit>
                    </ActionForm>
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No sessions on this day" />
        )}
      </Card>
      {open.length > 0 && (
        <Card title="Active plans">
          <ul className="rows">
            {open.map((p) => {
              const therapists = d.resources.filter(
                (r) => r.kind === "therapist" && r.active && r.therapies.includes(p.therapy_id),
              );
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-3">
                  <Avatar seed={p.patient_id} />
                  <span className="min-w-44 flex-1">
                    <Link href={`/doctor/patients/${p.patient_id}`} className="font-medium hover:underline">
                      {p.patient_name}
                    </Link>
                    <span className="block text-ink2">
                      {p.therapy}. {p.completed} of {p.sessions} done, {p.scheduled} booked. Until{" "}
                      {fmtDate(p.valid_until)}
                    </span>
                  </span>
                  {p.total_paisa > p.paid_paisa && <Badge tone="warn">{npr(p.total_paisa - p.paid_paisa)} due</Badge>}
                  {p.completed + p.scheduled < p.sessions &&
                    (rooms.length && therapists.length ? (
                      <Sheet trigger="Book session" title={`${p.patient_name}: ${p.therapy}`} close="Close">
                        <ActionForm action={planSession} className="grid gap-5 sm:grid-cols-2">
                          <Hidden plan={p.id} />
                          <Field
                            label="Day"
                            name="day"
                            type="date"
                            min={today()}
                            max={p.valid_until}
                            defaultValue={day}
                            required
                          />
                          <Field label="Starts at" name="time" type="time" step={300} required />
                          <Select label="Room" name="room" options={rooms.map((r) => [r.id, r.name])} />
                          <Select label="Therapist" name="therapist" options={therapists.map((r) => [r.id, r.name])} />
                          <div className="sm:col-span-full">
                            <Submit>Book session</Submit>
                          </div>
                        </ActionForm>
                      </Sheet>
                    ) : (
                      <span className="text-label text-warn">Add a room and a therapist for this therapy</span>
                    ))}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card
          title="Therapies"
          action={
            <Sheet
              size="sm"
              trigger={
                <>
                  <Plus size={14} />
                  Add
                </>
              }
              title="Add therapy"
              close="Close"
            >
              <TherapyForm />
            </Sheet>
          }
        >
          {d.therapies.length ? (
            <ul className="rows">
              {d.therapies.map((t) => (
                <li key={t.id} className="flex items-center gap-3">
                  <span className="flex-1">
                    <span className="font-medium">{t.name}</span>
                    <span className="block text-ink2">
                      {t.duration_minutes} min, {npr(t.price_paisa)}
                    </span>
                  </span>
                  {!t.active && <Badge>Not offered</Badge>}
                  <Sheet size="sm" variant="ghost" trigger="Edit" title={`Edit ${t.name}`} close="Close">
                    <TherapyForm value={t} />
                  </Sheet>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink2">Add the therapies you give.</p>
          )}
        </Card>
        <Card
          title="Rooms and therapists"
          action={
            <Sheet
              size="sm"
              trigger={
                <>
                  <Plus size={14} />
                  Add
                </>
              }
              title="Add room or therapist"
              close="Close"
            >
              <ActionForm action={addResource} reset className="grid gap-5">
                <Select
                  label="Type"
                  name="kind"
                  options={[
                    ["room", "Room"],
                    ["therapist", "Therapist"],
                  ]}
                />
                <Field label="Name" name="name" required maxLength={100} />
                <Submit>Add</Submit>
              </ActionForm>
            </Sheet>
          }
        >
          {d.resources.length ? (
            <ul className="rows">
              {d.resources.map((r) => (
                <ResourceRow key={r.id} item={r} therapies={d.therapies} />
              ))}
            </ul>
          ) : (
            <p className="text-ink2">Add at least one room and one therapist.</p>
          )}
        </Card>
      </div>
    </Page>
  );
}
