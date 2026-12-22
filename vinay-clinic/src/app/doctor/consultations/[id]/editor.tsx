"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Copy } from "runeicons-react";
import { emptyItem, type Chart, type Item } from "@/lib/clinic/chart";
import { Badge, Button, Card } from "@/ui/core";
import { ActionForm, Area, Field, Hidden, Submit, Tick } from "@/ui/form";
import { autosave, finish } from "../actions";
import { Medicines, type Catalog } from "./medicines";

export type Template = {
  id: string;
  kind: "pathya" | "note" | "follow_up";
  name: string;
  body_en: string;
  body_ne: string;
};
const SECTIONS = [
  ["complaint", "Complaint"],
  ["vitals", "Vitals"],
  ["ayurveda", "Ayurvedic assessment"],
  ["diagnosis", "Diagnosis"],
  ["prescription", "Prescription"],
  ["shared", "For the patient"],
  ["follow-up", "Follow-up"],
  ["private", "Private notes"],
] as const;
type Props = {
  id: string;
  version: number;
  chart: Chart;
  notes: string;
  medicines: Catalog[];
  templates: Template[];
  lastItems: Item[];
  language: string;
  aside: ReactNode;
};
type Status = "saved" | "dirty" | "saving" | "error";

const VITALS = [
  ["systolic", "Systolic (mmHg)"],
  ["diastolic", "Diastolic (mmHg)"],
  ["pulse", "Pulse (per min)"],
  ["temperature_c", "Temperature (°C)"],
  ["weight_kg", "Weight (kg)"],
  ["height_cm", "Height (cm)"],
  ["spo2", "SpO2 (%)"],
  ["respiration", "Breaths (per min)"],
  ["glucose_mg_dl", "Glucose (mg/dL)"],
] as const;
const AYURVEDA = [
  ["prakriti", "Prakriti"],
  ["vikriti", "Vikriti"],
  ["agni", "Agni"],
  ["nadi", "Nadi"],
  ["digestion", "Digestion"],
  ["appetite", "Appetite"],
  ["sleep", "Sleep"],
  ["bowel", "Bowel"],
] as const;
const LABEL: Record<Status, string> = {
  saved: "Saved",
  dirty: "Unsaved changes",
  saving: "Saving",
  error: "Not saved",
};
const DELAY = 900;

function useDraft({
  id,
  version,
  chart: initial,
  notes: initialNotes,
}: Pick<Props, "id" | "version" | "chart" | "notes">) {
  const [chart, setChart] = useState(initial);
  const [notes, setNotes] = useState(initialNotes);
  const [status, setStatus] = useState<Status>("saved");
  const [error, setError] = useState("");
  const live = useRef({ version, chart, notes, dirty: false, saving: undefined as Promise<boolean> | undefined });
  Object.assign(live.current, { chart, notes });

  const save = useCallback(async (): Promise<boolean> => {
    const s = live.current;
    if (s.saving) await s.saving;
    if (!s.dirty) return true;
    s.dirty = false;
    setStatus("saving");
    s.saving = autosave(id, s.version, s.chart, s.notes)
      .catch(() => ({ error: "No connection. Your text is still here, and saving will be tried again." }))
      .then((r) => {
        s.saving = undefined;
        if ("version" in r) {
          s.version = r.version;
          setError("");
          setStatus(s.dirty ? "dirty" : "saved");
          return true;
        }
        s.dirty = true;
        setError(r.error);
        setStatus("error");
        return false;
      });
    return s.saving;
  }, [id]);

  const touch = useCallback(() => {
    live.current.dirty = true;
    setStatus("dirty");
  }, []);
  useEffect(() => {
    if (!live.current.dirty) return;
    const timer = setTimeout(save, DELAY);
    return () => clearTimeout(timer);
  }, [chart, notes, save]);
  useEffect(() => {
    if (status !== "error") return;
    const timer = setTimeout(save, 8000);
    return () => clearTimeout(timer);
  }, [status, save]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (live.current.dirty || live.current.saving) e.preventDefault();
    };
    addEventListener("beforeunload", warn);
    return () => {
      removeEventListener("beforeunload", warn);
      void save();
    };
  }, [save]);

  return {
    chart,
    notes,
    status,
    error,
    save,
    version: () => live.current.version,
    edit: (change: Partial<Chart>) => {
      setChart((c) => ({ ...c, ...change }));
      touch();
    },
    editNotes: (text: string) => {
      setNotes(text);
      touch();
    },
  };
}

export function Editor(props: Props) {
  const { id, medicines, templates, lastItems, language, aside } = props;
  const { chart: c, notes, status, error, save, version, edit, editNotes } = useDraft(props);
  const bind = (
    key: "complaint" | "symptoms" | "duration" | "history" | "findings" | "provisional" | "confirmed" | "objectives",
  ) => ({ value: c[key], onChange: (e: { target: { value: string } }) => edit({ [key]: e.target.value }) });
  const share = (key: keyof Chart["shared"]) => ({
    value: c.shared[key],
    onChange: (e: { target: { value: string } }) => edit({ shared: { ...c.shared, [key]: e.target.value } }),
  });
  const body = (t: Template) => (language === "ne" && t.body_ne) || t.body_en;
  const insert = (kind: Template["kind"], add: (text: string) => void) => {
    const list = templates.filter((t) => t.kind === kind);
    return (
      list.length > 0 && (
        <div className="flex flex-wrap gap-2 sm:col-span-full">
          {list.map((t) => (
            <Button key={t.id} size="sm" onClick={() => add(body(t))}>
              {t.name}
            </Button>
          ))}
        </div>
      )
    );
  };
  const join = (a: string, b: string) => [a, b].filter(Boolean).join("\n");
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[1fr_320px]">
      <div className="grid min-w-0 gap-4">
        <Card id="complaint" title="Complaint and symptoms">
          <div className="grid gap-5 sm:grid-cols-2">
            <Area label="Chief complaint" {...bind("complaint")} />
            <Area wide={false} label="Symptoms" {...bind("symptoms")} />
            <Area wide={false} label="History of this problem" {...bind("history")} />
            <Field label="How long" maxLength={200} {...bind("duration")} />
          </div>
        </Card>
        <Card id="vitals" title="Vitals">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {VITALS.map(([k, label]) => (
              <Field
                key={k}
                label={label}
                type="number"
                inputMode="decimal"
                step="any"
                value={c.vitals[k] ?? ""}
                onChange={(e) =>
                  edit({ vitals: { ...c.vitals, [k]: e.target.value === "" ? null : Number(e.target.value) } })
                }
              />
            ))}
          </div>
        </Card>
        <Card id="ayurveda" title="Ayurvedic assessment">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-2">
            {AYURVEDA.map(([k, label]) => (
              <Field
                key={k}
                label={label}
                maxLength={200}
                value={c.ayurveda[k]}
                onChange={(e) => edit({ ayurveda: { ...c.ayurveda, [k]: e.target.value } })}
              />
            ))}
            <Area
              label="Observations"
              value={c.ayurveda.observations}
              onChange={(e) => edit({ ayurveda: { ...c.ayurveda, observations: e.target.value } })}
            />
          </div>
        </Card>
        <Card id="diagnosis" title="Diagnosis">
          <div className="grid gap-5 sm:grid-cols-2">
            <Area label="Examination findings" {...bind("findings")} />
            <Area wide={false} label="Provisional diagnosis" maxLength={1000} {...bind("provisional")} />
            <Area wide={false} label="Confirmed diagnosis" maxLength={1000} {...bind("confirmed")} />
            <Area label="Treatment goals" maxLength={1000} {...bind("objectives")} />
          </div>
        </Card>
        <Card
          id="prescription"
          title="Prescription"
          action={
            lastItems.length > 0 &&
            !c.items.length && (
              <Button size="sm" onClick={() => edit({ items: lastItems })}>
                <Copy size={14} />
                Copy last prescription
              </Button>
            )
          }
        >
          <Medicines
            items={c.items}
            catalog={medicines}
            onChange={(items) => edit({ items })}
            onAdd={() => edit({ items: [...c.items, emptyItem()] })}
          />
        </Card>
        <Card
          id="shared"
          title="What the patient will read"
          action={<Badge tone="accent">Shared after you confirm</Badge>}
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <Area wide={false} label="Symptoms, in simple words" {...share("symptoms")} />
            <Area wide={false} label="Assessment, in simple words" {...share("assessment")} />
            <Area label="Explanation" {...share("explanation")} />
            {insert("pathya", (t) => edit({ shared: { ...c.shared, diet: join(c.shared.diet, t) } }))}
            <Area wide={false} label="Food advice" {...share("diet")} />
            <Area wide={false} label="Daily life advice" {...share("lifestyle")} />
          </div>
        </Card>
        <Card id="follow-up" title="Follow-up">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="See again on"
              type="date"
              value={c.follow_up.due_on}
              onChange={(e) => edit({ follow_up: { ...c.follow_up, due_on: e.target.value } })}
            />
            <Field
              label="Note for the patient"
              maxLength={1000}
              value={c.follow_up.note}
              onChange={(e) => edit({ follow_up: { ...c.follow_up, note: e.target.value } })}
            />
            {insert("follow_up", (t) => edit({ follow_up: { ...c.follow_up, note: join(c.follow_up.note, t) } }))}
            <Tick
              label="Important, list it first"
              checked={c.follow_up.urgent}
              onChange={(e) => edit({ follow_up: { ...c.follow_up, urgent: e.target.checked } })}
            />
          </div>
        </Card>
        <Card id="private" title="Private notes" action={<Badge>Never shared</Badge>}>
          <div className="grid gap-4">
            {insert("note", (t) => editNotes(join(notes, t)))}
            <Area
              label="Only you can read these"
              maxLength={10000}
              value={notes}
              onChange={(e) => editNotes(e.target.value)}
            />
          </div>
        </Card>
      </div>
      <aside className="grid gap-4 max-xl:order-first xl:sticky xl:top-4">
        <Card className="max-xl:fixed max-xl:inset-x-3 max-xl:bottom-3 max-xl:z-20 max-xl:p-3!">
          <div className="grid gap-3 max-xl:grid-cols-[1fr_auto] max-xl:items-center">
            <p role="status" className="flex items-center gap-2 max-xl:pl-2">
              <span
                className={`size-2.5 rounded-full transition-colors ${status === "saved" ? "bg-good" : status === "error" ? "bg-live" : "animate-pulse bg-warn"}`}
              />
              {LABEL[status]}
            </p>
            {error && (
              <p role="alert" className="text-live max-xl:order-last max-xl:col-span-full">
                {error}
              </p>
            )}
            <ActionForm
              quiet
              action={async (prev, data) => {
                if (!(await save())) return { error: "Save the changes first, then finalize." };
                data.set("version", String(version()));
                return finish(prev, data);
              }}
            >
              <Hidden id={id} />
              <Submit className="w-full">Finalize</Submit>
            </ActionForm>
          </div>
        </Card>
        <nav className="card grid gap-1 max-xl:hidden" aria-label="Sections">
          {SECTIONS.map(([target, label]) => (
            <a key={target} href={`#${target}`} className="nav-item">
              {label}
            </a>
          ))}
        </nav>
        {aside}
      </aside>
    </div>
  );
}
