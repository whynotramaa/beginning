import { notFound } from "next/navigation";
import { z } from "zod";
import { thread } from "@/lib/clinic/messages";
import type { Patient } from "@/lib/clinic/patients";
import { withActor } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { ButtonLink, Card, Empty, Page } from "@/ui/core";
import { Live } from "@/ui/interactive";
import { Composer, Thread } from "@/ui/thread";
import { reply } from "../../daily";

export const metadata = { title: "Conversation" };

export default async function Conversation({ params }: { params: Promise<{ id: string }> }) {
  const [{ actor }, { id }] = await Promise.all([requireStaff(), params]);
  if (!z.uuid().safeParse(id).success) notFound();
  const d = await withActor(actor, async (q) => {
    const [patient] = await q<Patient>`select * from patients where id = ${id}`;
    return patient && { patient, messages: await thread(q, actor, id) };
  });
  if (!d) notFound();
  return (
    <Page title={d.patient.full_name} action={<ButtonLink href={`/doctor/patients/${id}`}>Patient record</ButtonLink>}>
      <Live every={10_000} />
      <Card>
        <div className="grid gap-5">
          {d.messages.length ? (
            <Thread messages={d.messages} mine="doctor" lang="en" />
          ) : (
            <Empty title="No messages yet" />
          )}
          <Composer action={reply} patient={id} label="Write a reply" send="Send" />
        </div>
      </Card>
    </Page>
  );
}
