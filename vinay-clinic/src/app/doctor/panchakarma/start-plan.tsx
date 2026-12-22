import type { Therapy } from "@/lib/clinic/panchakarma";
import { addDays, today } from "@/lib/format";
import { ActionForm, Field, Hidden, Select, Submit } from "@/ui/form";
import { Sheet } from "@/ui/interactive";
import { startPlan } from "../stock";

export const StartPlan = ({ patient, therapies }: { patient: string; therapies: Therapy[] }) =>
  therapies.length > 0 && (
    <Sheet size="sm" trigger="New plan" title="New therapy plan" close="Close">
      <ActionForm action={startPlan} quiet className="grid gap-5 sm:grid-cols-2">
        <Hidden patient={patient} />
        <Select
          wide
          label="Therapy"
          name="therapy"
          options={therapies.map((t) => [t.id, `${t.name}, ${t.duration_minutes} min`])}
        />
        <Field label="Sessions" name="sessions" type="number" min={1} max={60} defaultValue={7} required />
        <Field
          label="Use before"
          name="valid_until"
          type="date"
          min={today()}
          defaultValue={addDays(today(), 60)}
          required
        />
        <Field
          wide
          label="Price for all sessions (NPR)"
          name="price"
          inputMode="decimal"
          required
          hint="This creates an issued bill."
        />
        <div className="sm:col-span-full">
          <Submit>Start plan</Submit>
        </div>
      </ActionForm>
    </Sheet>
  );
