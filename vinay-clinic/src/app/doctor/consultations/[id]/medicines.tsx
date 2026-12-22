"use client";

import { Plus, X } from "runeicons-react";
import { FORMULATIONS, MEALS, TIMES, type Item } from "@/lib/clinic/chart";
import { en } from "@/messages/en";
import { Button, Empty } from "@/ui/core";
import { Field, Select } from "@/ui/form";

export type Catalog = { name: string; formulation: string; strength: string; unit: string };
const MEAL_LABEL = { ...en.medicine, not_specified: "Not specified", other: "Other, see instructions" };

export function Medicines({
  items,
  catalog,
  onChange,
  onAdd,
}: {
  items: Item[];
  catalog: Catalog[];
  onChange: (items: Item[]) => void;
  onAdd: () => void;
}) {
  const change = (n: number, patch: Partial<Item>) => onChange(items.map((i, k) => (k === n ? { ...i, ...patch } : i)));
  const pick = (n: number, name: string) => {
    const known = catalog.find((m) => m.name === name);
    change(
      n,
      known
        ? {
            name,
            formulation: known.formulation as Item["formulation"],
            strength: known.strength,
            dose_unit: known.unit || items[n]!.dose_unit,
          }
        : { name },
    );
  };
  const text = (
    n: number,
    key:
      | "strength"
      | "dose"
      | "dose_unit"
      | "frequency"
      | "exact_time"
      | "anupana"
      | "quantity"
      | "instructions"
      | "route",
  ) => ({
    value: items[n]![key],
    onChange: (e: { target: { value: string } }) => change(n, { [key]: e.target.value }),
  });
  return (
    <div className="grid gap-4">
      <datalist id="medicines">
        {catalog.map((m) => (
          <option key={`${m.name}${m.strength}`} value={m.name}>{`${m.formulation} ${m.strength}`}</option>
        ))}
      </datalist>
      {!items.length && <Empty title="No medicine prescribed">You can finalize without one.</Empty>}
      {items.map((item, n) => (
        <fieldset key={n} className="rise grid gap-4 rounded-card border border-line p-4">
          <legend className="sr-only">Medicine {n + 1}</legend>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Field
                label={`Medicine ${n + 1}`}
                list="medicines"
                maxLength={200}
                value={item.name}
                onChange={(e) => pick(n, e.target.value)}
              />
            </div>
            <Button
              variant="ghost"
              icon
              aria-label={`Remove ${item.name || `medicine ${n + 1}`}`}
              onClick={() => onChange(items.filter((_, k) => k !== n))}
            >
              <X size={20} />
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Select
              label="Form"
              value={item.formulation}
              options={FORMULATIONS.map((f) => [f, f])}
              onChange={(e) => change(n, { formulation: e.target.value as Item["formulation"] })}
            />
            <Field label="Strength" maxLength={100} {...text(n, "strength")} />
            <Field label="Dose" maxLength={50} {...text(n, "dose")} />
            <Field label="Unit" placeholder="g, ml, tablet" maxLength={50} {...text(n, "dose_unit")} />
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Times of day">
            {TIMES.map((t) => (
              <label
                key={t}
                className="btn cursor-pointer has-checked:bg-accent! has-checked:text-on-accent"
                data-size="sm"
                data-variant="soft"
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={item.times.includes(t)}
                  onChange={(e) =>
                    change(n, { times: TIMES.filter((x) => (x === t ? e.target.checked : item.times.includes(x))) })
                  }
                />
                {en.medicine[t]}
              </label>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Select
              label="Food"
              value={item.meal}
              options={MEALS.map((m) => [m, MEAL_LABEL[m]])}
              onChange={(e) => change(n, { meal: e.target.value as Item["meal"] })}
            />
            <Field
              label="Days"
              type="number"
              min={1}
              max={365}
              value={item.days ?? ""}
              onChange={(e) => change(n, { days: e.target.value === "" ? null : Number(e.target.value) })}
            />
            <Field label="Take with (anupana)" maxLength={200} {...text(n, "anupana")} />
            <Field label="Quantity to give" maxLength={50} {...text(n, "quantity")} />
          </div>
          <details className="more">
            <summary>More options</summary>
            <div className="grid grid-cols-2 gap-4 pt-2 sm:grid-cols-3">
              <Field label="Frequency" maxLength={100} {...text(n, "frequency")} />
              <Field label="Exact time" maxLength={50} {...text(n, "exact_time")} />
              <Field label="Route" maxLength={100} {...text(n, "route")} />
            </div>
          </details>
          <Field label="Instructions" maxLength={500} {...text(n, "instructions")} />
        </fieldset>
      ))}
      <div>
        <Button onClick={onAdd} disabled={items.length >= 30}>
          <Plus size={18} />
          Add medicine
        </Button>
      </div>
    </div>
  );
}
