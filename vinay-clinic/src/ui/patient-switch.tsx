"use client";

import { startTransition } from "react";
import { ChevronDown } from "runeicons-react";
import { choosePatient } from "@/app/preferences";

export function PatientSwitch({
  people,
  active,
  label,
}: {
  people: { id: string; full_name: string }[];
  active: string;
  label: string;
}) {
  if (people.length < 2) return <span className="truncate font-medium">{people[0]?.full_name}</span>;
  return (
    <label className="relative flex min-w-0 items-center gap-1 font-medium">
      <span className="sr-only">{label}</span>
      <select
        key={active}
        defaultValue={active}
        className="min-h-12 min-w-0 max-w-44 appearance-none truncate rounded-control bg-transparent pr-6"
        onChange={(e) => {
          const data = new FormData();
          data.set("patient", e.target.value);
          startTransition(() => choosePatient(data));
        }}
      >
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.full_name}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-0 text-ink3">
        <ChevronDown size={16} />
      </span>
    </label>
  );
}
