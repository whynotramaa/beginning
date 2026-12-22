import { notFound } from "next/navigation";
import { Printer } from "runeicons-react";
import { z } from "zod";
import { audit } from "@/lib/clinic/common";
import { releasedFor } from "@/lib/clinic/encounters";
import { withActor } from "@/lib/db";
import { i18n } from "@/lib/i18n";
import { clinicInfo } from "@/lib/public";
import { requirePatient } from "@/lib/session";
import { ButtonLink } from "@/ui/core";
import { PrintButton } from "@/ui/interactive";
import { RecordSheet } from "@/ui/record";

export const metadata = { title: "Prescription" };

export default async function Record({ params }: { params: Promise<{ id: string }> }) {
  const [{ t, lang }, { actor }, { profile }, { id }] = await Promise.all([
    i18n(),
    requirePatient(),
    clinicInfo(),
    params,
  ]);
  if (!z.uuid().safeParse(id).success) notFound();
  const record = await withActor(actor, async (q) => {
    const [found] = await releasedFor(q, { encounterId: id });
    if (found) await audit(q, actor, "record.view", "encounter", id);
    return found;
  });
  if (!record) notFound();
  return (
    <div className="grid gap-4">
      <div className="no-print flex justify-between gap-2">
        <ButtonLink href="/patient/records" variant="ghost" className="bleed-start">
          {t.common.back}
        </ButtonLink>
        <PrintButton>
          <Printer size={18} />
          {t.records.print}
        </PrintButton>
      </div>
      <RecordSheet record={record} profile={profile} t={t} lang={lang} />
    </div>
  );
}
