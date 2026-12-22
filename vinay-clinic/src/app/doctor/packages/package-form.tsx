"use client";

import { useState } from "react";
import { Plus } from "runeicons-react";
import { Button } from "@/ui/core";
import { ActionForm, Area, Field, Submit, Tick } from "@/ui/form";
import { addPackage } from "../money";

export function PackageForm() {
  const [count, setCount] = useState(3);
  return (
    <ActionForm action={addPackage} reset className="grid gap-5 sm:grid-cols-2">
      <Field label="Name in English" name="name_en" required />
      <Field label="Name in Nepali" name="name_ne" lang="ne" />
      <Field label="Price (NPR)" name="price" inputMode="decimal" required />
      <Field label="Months" name="months" type="number" min={1} max={60} defaultValue={12} required />
      <fieldset className="grid gap-3 sm:col-span-full">
        <legend className="mb-2 font-medium text-ink2">Benefits. Leave uses empty for unlimited.</legend>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="rise grid grid-cols-[1fr_96px] gap-3">
            <input
              className="input"
              name="benefit"
              aria-label={`Benefit ${i + 1}`}
              placeholder="Consultation"
              maxLength={200}
            />
            <input
              className="input"
              name="benefit_uses"
              type="number"
              min={1}
              aria-label={`Uses of benefit ${i + 1}`}
              placeholder="Uses"
            />
          </div>
        ))}
        <div>
          <Button size="sm" onClick={() => setCount((n) => n + 1)}>
            <Plus size={18} />
            Add benefit
          </Button>
        </div>
      </fieldset>
      <Area label="Terms in English" name="terms_en" maxLength={1000} />
      <Area label="Terms in Nepali" name="terms_ne" lang="ne" maxLength={1000} />
      <Tick name="is_public" label="Show on the public website" />
      <div className="sm:col-span-full">
        <Submit>Create package</Submit>
      </div>
    </ActionForm>
  );
}
