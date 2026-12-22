import { Plus } from "runeicons-react";
import { FORMULATIONS } from "@/lib/clinic/chart";
import { withActor } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { Badge, Card, Empty, Page } from "@/ui/core";
import { ActionForm, Field, Hidden, Select, Submit, Tick } from "@/ui/form";
import { Sheet } from "@/ui/interactive";
import { saveMedicine } from "../library";

export const metadata = { title: "Medicines" };
type Medicine = {
  id: string;
  name: string;
  formulation: string;
  strength: string;
  manufacturer: string;
  unit: string;
  reorder_level: number;
  active: boolean;
};

const Form = ({ value }: { value?: Medicine }) => (
  <ActionForm action={saveMedicine} reset={!value} className="grid gap-5 sm:grid-cols-2">
    <Hidden id={value?.id} />
    <Field wide label="Name" name="name" required minLength={2} maxLength={200} defaultValue={value?.name} />
    <Select
      label="Form"
      name="formulation"
      options={FORMULATIONS.map((f) => [f, f])}
      defaultValue={value?.formulation}
    />
    <Field label="Strength" name="strength" maxLength={200} defaultValue={value?.strength} />
    <Field label="Dose unit" name="unit" placeholder="g, ml, tablet" maxLength={200} defaultValue={value?.unit} />
    <Field label="Maker" name="manufacturer" maxLength={200} defaultValue={value?.manufacturer} />
    <Field
      label="Warn when stock is below"
      name="reorder_level"
      type="number"
      min={0}
      defaultValue={value?.reorder_level ?? 0}
    />
    {value && <Tick label="In use" name="active" defaultChecked={value.active} />}
    <div className="sm:col-span-full">
      <Submit>Save</Submit>
    </div>
  </ActionForm>
);

export default async function Medicines() {
  const { actor } = await requireStaff();
  const list = await withActor(
    actor,
    (q) => q<Medicine>`select * from medicines order by active desc, lower(name) limit 1000`,
  );
  return (
    <Page
      title="Medicines"
      lead="Names suggested while you prescribe."
      action={
        <Sheet
          variant="primary"
          trigger={
            <>
              <Plus size={20} />
              Add medicine
            </>
          }
          title="Add medicine"
          close="Close"
        >
          <Form />
        </Sheet>
      }
    >
      <Card>
        {list.length ? (
          <ul className="rows">
            {list.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3">
                <span className="min-w-40 flex-1">
                  <span className="font-semibold">{m.name}</span> {m.strength}
                  <span className="block text-ink2">{[m.formulation, m.manufacturer].filter(Boolean).join(", ")}</span>
                </span>
                {!m.active && <Badge>Not in use</Badge>}
                <Sheet size="sm" variant="ghost" trigger="Edit" title={`Edit ${m.name}`} close="Close">
                  <Form value={m} />
                </Sheet>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No medicines yet">Add the ones you prescribe most.</Empty>
        )}
      </Card>
    </Page>
  );
}
