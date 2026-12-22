import { Plus } from "runeicons-react";
import { withActor } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { Badge, Card, Empty, Page } from "@/ui/core";
import { ActionForm, Area, Field, Hidden, Select, Submit, Tick } from "@/ui/form";
import { Sheet } from "@/ui/interactive";
import type { Template } from "../consultations/[id]/editor";
import { saveTemplate } from "../library";

export const metadata = { title: "Templates" };
const KINDS = [
  ["pathya", "Food and daily life advice"],
  ["follow_up", "Follow-up note"],
  ["note", "Private note"],
] as const;
type Row = Template & { active: boolean };

const Form = ({ value }: { value?: Row }) => (
  <ActionForm action={saveTemplate} reset={!value} className="grid gap-5">
    <Hidden id={value?.id} />
    <Select label="Used for" name="kind" options={KINDS} defaultValue={value?.kind} />
    <Field label="Name" name="name" required minLength={2} maxLength={200} defaultValue={value?.name} />
    <Area label="Text in English" name="body_en" required maxLength={2000} defaultValue={value?.body_en} />
    <Area label="Text in Nepali" lang="ne" name="body_ne" maxLength={2000} defaultValue={value?.body_ne} />
    {value && <Tick label="In use" name="active" defaultChecked={value.active} />}
    <Submit>Save</Submit>
  </ActionForm>
);

export default async function Templates() {
  const { actor } = await requireStaff();
  const list = await withActor(actor, (q) => q<Row>`select * from templates order by active desc, name`);
  return (
    <Page
      title="Templates"
      lead="Text you use often. One tap adds it to a consultation."
      action={
        <Sheet
          variant="primary"
          trigger={
            <>
              <Plus size={20} />
              Add template
            </>
          }
          title="Add template"
          close="Close"
        >
          <Form />
        </Sheet>
      }
    >
      {!list.length && (
        <Card>
          <Empty title="No templates yet">Start with the food advice you give most.</Empty>
        </Card>
      )}
      {KINDS.map(([kind, label]) => {
        const rows = list.filter((t) => t.kind === kind);
        return (
          rows.length > 0 && (
            <Card key={kind} title={label}>
              <ul className="rows">
                {rows.map((t) => (
                  <li key={t.id} className="flex items-start gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold">{t.name}</span>
                      <span className="line-clamp-2 text-ink2">{t.body_en}</span>
                    </span>
                    {!t.active && <Badge>Not in use</Badge>}
                    <Sheet size="sm" variant="ghost" trigger="Edit" title={`Edit ${t.name}`} close="Close">
                      <Form value={t} />
                    </Sheet>
                  </li>
                ))}
              </ul>
            </Card>
          )
        );
      })}
    </Page>
  );
}
