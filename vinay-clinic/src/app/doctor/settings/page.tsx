import { Plus, X } from "runeicons-react";
import type { Service } from "@/lib/clinic/booking";
import { FEATURES, type Feature } from "@/lib/clinic/features";
import { POLICY, PROFILE, allSettings, type ProfileKey } from "@/lib/clinic/settings";
import { withActor } from "@/lib/db";
import { at, fmtDate, fmtTime, npr, today } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { Alert, Badge, Card, Page } from "@/ui/core";
import { ActionForm, Area, Field, Hidden, Select, Submit, Tick } from "@/ui/form";
import { Sheet } from "@/ui/interactive";
import { addException, addHours, removeException, removeHours, saveProfile, saveRules, saveService } from "./actions";

export const metadata = { title: "Settings" };
const TABS = [
  ["profile", "Clinic details"],
  ["hours", "Hours"],
  ["services", "Services"],
  ["rules", "Rules and features"],
] as const;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const KINDS = [
  ["consultation", "Consultations"],
  ["communication", "Messages"],
] as const;
const LONG = new Set<ProfileKey>(["about_en", "about_ne", "package_en", "package_ne"]);
type Hours = { id: string; kind: string; weekday: number; opens: string; closes: string };
type Exception = { id: string; kind: string; day: string; opens: string | null; closes: string | null; note: string };
const span = (o: string, c: string) => `${fmtTime(at(today(), o))} - ${fmtTime(at(today(), c))}`;

const ServiceForm = ({ value: s }: { value?: Service }) => (
  <ActionForm action={saveService} reset={!s} className="grid gap-5 sm:grid-cols-2">
    <Hidden id={s?.id} />
    <Field label="Name in English" name="name_en" required defaultValue={s?.name_en} />
    <Field label="Name in Nepali" lang="ne" name="name_ne" defaultValue={s?.name_ne} />
    <Area
      wide={false}
      label="Description in English"
      name="description_en"
      maxLength={300}
      defaultValue={s?.description_en}
    />
    <Area
      wide={false}
      label="Description in Nepali"
      lang="ne"
      name="description_ne"
      maxLength={300}
      defaultValue={s?.description_ne}
    />
    <Field
      label="Minutes"
      name="duration"
      type="number"
      min={5}
      max={240}
      required
      defaultValue={s?.duration_minutes ?? 15}
    />
    <Field
      label="Fee (NPR)"
      hint="0 shows Ask at the clinic"
      name="price"
      inputMode="decimal"
      required
      defaultValue={s ? s.price_paisa / 100 : "0"}
    />
    <div className="sm:col-span-full">
      <Tick label="Patients can book this online" name="online" defaultChecked={s?.online ?? true} />
      {s && <Tick label="Offer this service" name="active" defaultChecked={s.active} />}
    </div>
    <div className="sm:col-span-full">
      <Submit>Save</Submit>
    </div>
  </ActionForm>
);

export default async function Settings({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const [{ actor, features }, query] = await Promise.all([requireStaff(), searchParams]);
  const tab = TABS.find(([k]) => k === query.tab)?.[0] ?? "profile";
  const d = await withActor(actor, async (q) => ({
    saved: await allSettings(q),
    services: await q<Service>`select * from services order by active desc, created_at`,
    hours: await q<Hours>`select * from availability_rules order by weekday, opens`,
    exceptions: await q<Exception>`select * from availability_exceptions where day >= ${today()} order by day`,
  }));
  return (
    <Page title="Settings">
      <nav className="seg justify-self-start" aria-label="Settings">
        {TABS.map(([k, label]) => (
          <a key={k} href={`?tab=${k}`} aria-current={k === tab ? "page" : undefined}>
            {label}
          </a>
        ))}
      </nav>
      {tab === "profile" && (
        <>
          <Alert tone="warn" title="Only ticked details appear on the website and prescriptions">
            Check each one before you publish it. Do not publish the doctor&apos;s personal phone number.
          </Alert>
          <Card>
            <ActionForm action={saveProfile} className="grid gap-6 sm:grid-cols-2">
              {(Object.entries(PROFILE) as [ProfileKey, string][])
                .filter(([k]) => !k.startsWith("package"))
                .map(([key, label]) => {
                  const Input = LONG.has(key) ? Area : Field;
                  return (
                    <div key={key} className={LONG.has(key) ? "sm:col-span-full" : ""}>
                      <Input
                        label={label}
                        name={key}
                        defaultValue={d.saved[key]?.value}
                        lang={key.endsWith("_ne") ? "ne" : undefined}
                      />
                      <Tick label="Show publicly" name={`public_${key}`} defaultChecked={d.saved[key]?.is_public} />
                    </div>
                  );
                })}
              <div className="sm:col-span-full">
                <Submit>Save details</Submit>
              </div>
            </ActionForm>
          </Card>
        </>
      )}
      {tab === "hours" && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {KINDS.map(([kind, title]) => (
            <Card key={kind} title={title}>
              <dl className="rows">
                {DAYS.map((name, w) => (
                  <div key={name} className="flex flex-wrap items-center gap-2">
                    <dt className="mr-auto">{name}</dt>
                    {d.hours
                      .filter((h) => h.kind === kind && h.weekday === w)
                      .map((h) => (
                        <dd key={h.id}>
                          <ActionForm action={removeHours} className="badge num pr-1!">
                            <Hidden id={h.id} />
                            {span(h.opens, h.closes)}
                            <button
                              className="grid size-7 place-items-center rounded-full hover:bg-s3"
                              aria-label={`Remove ${name} ${span(h.opens, h.closes)}`}
                            >
                              <X size={14} />
                            </button>
                          </ActionForm>
                        </dd>
                      ))}
                  </div>
                ))}
              </dl>
            </Card>
          ))}
          <Card title="Add hours">
            <ActionForm action={addHours} className="grid gap-5 sm:grid-cols-2">
              <Select wide label="For" name="kind" options={KINDS} />
              <Field label="Opens" name="opens" type="time" required />
              <Field label="Closes" name="closes" type="time" required />
              <fieldset className="flex flex-wrap gap-2 sm:col-span-full">
                <legend className="mb-1.5">Days</legend>
                {DAYS.map((name, w) => (
                  <label
                    key={name}
                    className="btn cursor-pointer has-checked:bg-accent! has-checked:text-on-accent has-focus-visible:outline-2"
                    data-size="sm"
                    data-variant="soft"
                  >
                    <input type="checkbox" className="sr-only" name="weekday" value={w} />
                    {name.slice(0, 3)}
                  </label>
                ))}
              </fieldset>
              <div className="sm:col-span-full">
                <Submit>Add hours</Submit>
              </div>
            </ActionForm>
          </Card>
          <Card title="Holidays and special days">
            <ActionForm action={addException} reset className="grid gap-5 sm:grid-cols-2">
              <Field label="Day" name="day" type="date" min={today()} required />
              <Select label="For" name="kind" options={KINDS} />
              <Field label="Opens" hint="Leave empty to close all day" name="opens" type="time" />
              <Field label="Closes" name="closes" type="time" />
              <Field wide label="Note" hint="Optional" name="note" maxLength={200} />
              <div className="sm:col-span-full">
                <Submit variant="soft">Save day</Submit>
              </div>
            </ActionForm>
            {d.exceptions.length > 0 && (
              <ul className="rows mt-6 border-t border-line pt-4">
                {d.exceptions.map((e) => (
                  <li key={e.id} className="flex items-center gap-3">
                    <span className="flex-1">
                      <span className="font-medium">{fmtDate(e.day)}</span>
                      <span className="block text-ink2">
                        {e.kind === "consultation" ? "Consultations" : "Messages"}:{" "}
                        {e.opens ? span(e.opens, e.closes!) : "closed"}
                        {e.note && `. ${e.note}`}
                      </span>
                    </span>
                    <ActionForm action={removeException}>
                      <Hidden id={e.id} />
                      <Submit size="sm" variant="ghost">
                        Remove
                      </Submit>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
      {tab === "services" && (
        <Card
          title="Services"
          action={
            <Sheet
              size="sm"
              variant="primary"
              trigger={
                <>
                  <Plus size={14} />
                  Add service
                </>
              }
              title="Add service"
              close="Close"
            >
              <ServiceForm />
            </Sheet>
          }
        >
          <ul className="rows">
            {d.services.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3">
                <span className="min-w-44 flex-1">
                  <span className="font-medium">{s.name_en}</span>
                  <span className="block text-ink2">
                    {s.duration_minutes} min, {s.price_paisa ? npr(s.price_paisa) : "no fee shown"}
                  </span>
                </span>
                <Badge tone={s.active ? "good" : undefined}>
                  {s.active ? (s.online ? "Online booking" : "Clinic only") : "Not offered"}
                </Badge>
                <Sheet size="sm" variant="ghost" trigger="Edit" title={`Edit ${s.name_en}`} close="Close">
                  <ServiceForm value={s} />
                </Sheet>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {tab === "rules" && (
        <ActionForm action={saveRules} className="grid gap-4">
          <Card title="Booking rules">
            <div className="grid gap-5 sm:grid-cols-2">
              {Object.entries(POLICY).map(([key, p]) => (
                <Field
                  key={key}
                  label={p.label}
                  name={key}
                  type="number"
                  min={p.min}
                  max={p.max}
                  required
                  defaultValue={d.saved[key]?.value ?? p.value}
                />
              ))}
            </div>
          </Card>
          <Card title="Features">
            <div className="rows">
              {(Object.entries(FEATURES) as [Feature, { label: string }][]).map(([key, f]) => (
                <Tick key={key} name={key} label={f.label} defaultChecked={features[key]} />
              ))}
            </div>
          </Card>
          <div>
            <Submit>Save rules</Submit>
          </div>
        </ActionForm>
      )}
    </Page>
  );
}
