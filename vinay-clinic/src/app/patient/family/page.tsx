import { UserPlus } from "runeicons-react";
import { ageFrom } from "@/lib/format";
import { RELATIONS } from "@/lib/clinic/patients";
import { i18n } from "@/lib/i18n";
import { requirePatient } from "@/lib/session";
import { Avatar, Badge, Card, Page } from "@/ui/core";
import { ActionForm, Field, Hidden, HoldSubmit, Select, Submit, Tick } from "@/ui/form";
import { Sheet } from "@/ui/interactive";
import { PersonFields } from "@/ui/person-fields";
import { addFamily, claimRecord, editPerson, removeFamily } from "../actions";

export const metadata = { title: "Family" };

export default async function Family() {
  const [{ t }, { people }] = await Promise.all([i18n(), requirePatient()]);
  const relations = RELATIONS.map((r) => [r, t.person[r]] as const);
  return (
    <Page
      title={t.family.title}
      lead={t.family.lead}
      action={
        <Sheet
          variant="primary"
          trigger={
            <>
              <UserPlus size={20} />
              {t.family.add}
            </>
          }
          title={t.family.add}
          close={t.common.close}
        >
          <ActionForm action={addFamily} reset className="grid gap-5">
            <Select label={t.person.relation} name="relation" options={relations} />
            <PersonFields t={t.person} />
            <Tick name="consent" required label={t.person.consent} />
            <Submit>{t.family.save}</Submit>
          </ActionForm>
        </Sheet>
      }
    >
      <Card>
        <ul className="rows">
          {people.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-4">
              <Avatar seed={p.id} size={52} />
              <div className="min-w-40 flex-1">
                <p className="font-semibold">
                  {p.full_name} <span className="num font-normal text-ink3">#{p.code}</span>
                </p>
                <p className="flex items-center gap-2 text-ink2">
                  <Badge>{t.person[p.relation as "self"]}</Badge>
                  {p.dob && `${ageFrom(p.dob)} ${t.person.years}`}
                </p>
              </div>
              <Sheet
                size="sm"
                trigger={t.family.edit}
                title={`${t.family.edit}: ${p.full_name}`}
                close={t.common.close}
              >
                <ActionForm action={editPerson} className="grid gap-5">
                  <Hidden id={p.id} />
                  <PersonFields t={t.person} value={p} />
                  <Submit>{t.common.save}</Submit>
                </ActionForm>
                {p.relation !== "self" && (
                  <ActionForm action={removeFamily} className="mt-6 border-t border-line pt-5">
                    <Hidden id={p.id} />
                    <HoldSubmit hint={t.family.removeHint}>{t.family.remove}</HoldSubmit>
                  </ActionForm>
                )}
              </Sheet>
            </li>
          ))}
        </ul>
      </Card>
      <Card title={t.family.claimTitle}>
        <p className="-mt-2 mb-5 text-ink2">{t.family.claimLead}</p>
        <ActionForm action={claimRecord} reset className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
          <Field label={t.family.code} name="code" required autoComplete="off" autoCapitalize="characters" />
          <Select label={t.person.relation} name="relation" options={relations} />
          <Submit variant="soft">{t.family.connect}</Submit>
        </ActionForm>
      </Card>
    </Page>
  );
}
