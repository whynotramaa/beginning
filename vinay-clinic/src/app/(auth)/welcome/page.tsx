import { redirect } from "next/navigation";
import Link from "next/link";
import { claimRecord, createSelf } from "@/app/patient/actions";
import { profiles } from "@/lib/clinic/patients";
import { withActor } from "@/lib/db";
import { i18n } from "@/lib/i18n";
import { requireUser } from "@/lib/session";
import { ActionForm, Field, Hidden, Select, Submit, Tick } from "@/ui/form";
import { PersonFields } from "@/ui/person-fields";

export const metadata = { title: "Welcome" };

export default async function Welcome() {
  const [s, { t }] = await Promise.all([requireUser(), i18n()]);
  if (s.staff) redirect("/doctor");
  const actor = { userId: s.user.id };
  if ((await withActor(actor, (q) => profiles(q, actor))).length) redirect("/patient");
  return (
    <>
      <div>
        <h1 className="text-title">{t.welcome.title}</h1>
        <p className="mt-1 text-ink2">{t.welcome.lead}</p>
      </div>
      <ActionForm action={createSelf} quiet className="grid gap-5">
        <PersonFields t={t.person} value={{ full_name: s.user.name, phone: s.user.phone ?? null }} />
        <Tick
          name="consent"
          required
          label={
            <>
              {t.welcome.consent}{" "}
              <Link href="/privacy" target="_blank" className="underline">
                {t.footer.privacy}
              </Link>
            </>
          }
        />
        <Submit size="lg">{t.welcome.save}</Submit>
      </ActionForm>
      <details className="more card">
        <summary>{t.welcome.claimTitle}</summary>
        <ActionForm action={claimRecord} quiet className="grid gap-4 pt-2">
          <p className="text-ink2">{t.welcome.claim}</p>
          <Hidden next="1" />
          <Field label={t.family.code} name="code" required autoComplete="off" autoCapitalize="characters" />
          <Select
            label={t.person.relation}
            name="relation"
            options={(["self", "child", "parent", "spouse", "other"] as const).map((r) => [r, t.person[r]])}
          />
          <Submit variant="soft">{t.family.connect}</Submit>
        </ActionForm>
      </details>
    </>
  );
}
