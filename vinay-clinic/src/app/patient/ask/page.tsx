import { CircleAlert, Clock } from "runeicons-react";
import { communication, hasVisited, thread } from "@/lib/clinic/messages";
import { withActor } from "@/lib/db";
import { fmtDateTime, fmtTime } from "@/lib/format";
import { fill, i18n } from "@/lib/i18n";
import { requirePatient } from "@/lib/session";
import { Alert, ButtonLink, Card, Empty, Page } from "@/ui/core";
import { Live } from "@/ui/interactive";
import { Composer, Thread } from "@/ui/thread";
import { ask } from "../actions";

export const metadata = { title: "Ask Doctor" };

export default async function Ask() {
  const [{ t, lang }, { actor, active, features }] = await Promise.all([i18n(), requirePatient()]);
  if (!features.messaging) return <Empty title={t.ask.off} />;
  const { messages, hours, known } = await withActor(actor, async (q) => ({
    messages: await thread(q, actor, active.id),
    hours: await communication(q),
    known: await hasVisited(q, active.id),
  }));
  return (
    <Page title={t.ask.title} lead={active.full_name}>
      <Live every={hours.open ? 10_000 : 60_000} />
      <Alert
        tone={hours.open ? "good" : undefined}
        icon={<Clock size={18} />}
        title={hours.open ? fill(t.ask.open, { t: fmtTime(hours.to!, lang) }) : t.ask.closed}
      >
        {!hours.open && (hours.from ? fill(t.ask.next, { t: fmtDateTime(hours.from, lang) }) : t.ask.noNext)}
      </Alert>
      <Card>
        <div className="grid gap-5">
          {messages.length ? (
            <Thread messages={messages} mine="patient" lang={lang} />
          ) : (
            <Empty
              title={t.ask.none}
              action={
                !known && (
                  <ButtonLink href="/patient/book" variant="primary">
                    {t.patient.tabs.book}
                  </ButtonLink>
                )
              }
            >
              {known ? t.ask.noneLead : t.ask.needVisit}
            </Empty>
          )}
          {known && hours.open && <Composer action={ask} patient={active.id} label={t.ask.input} send={t.ask.send} />}
        </div>
      </Card>
      <p className="flex gap-2 text-ink2">
        <CircleAlert size={18} />
        <span>{t.ask.notUrgent}</span>
      </p>
    </Page>
  );
}
