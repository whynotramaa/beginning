import type { Patient } from "@/lib/clinic/patients";
import type { Messages } from "@/messages/en";
import { Area, Field, Select } from "./form";

export function PersonFields({ t, value, name }: { t: Messages["person"]; value?: Patient; name?: string }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field
        wide
        label={t.name}
        name="full_name"
        required
        minLength={2}
        maxLength={120}
        defaultValue={value?.full_name ?? name}
      />
      <Field
        label={t.dob}
        hint={t.optional}
        name="dob"
        type="date"
        min="1900-01-02"
        max={new Date().toISOString().slice(0, 10)}
        defaultValue={value?.dob ?? ""}
      />
      <Select
        label={t.sex}
        name="sex"
        defaultValue={value?.sex ?? "unspecified"}
        options={(["unspecified", "female", "male", "other"] as const).map((s) => [s, t[s]])}
      />
      <Field label={t.phone} hint={t.optional} name="phone" type="tel" defaultValue={value?.phone ?? ""} />
      <Field
        label={t.emergency}
        hint={t.emergencyHint}
        name="emergency_contact"
        maxLength={200}
        defaultValue={value?.emergency_contact}
      />
      <Area label={t.address} hint={t.optional} name="address" maxLength={300} defaultValue={value?.address} />
    </div>
  );
}
