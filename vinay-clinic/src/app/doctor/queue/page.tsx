import { Tv, UserPlus } from "runeicons-react";
import { pendingUrgent, todayQueue } from "@/lib/clinic/queue";
import { withActor } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { ButtonLink, Card, Empty, Page } from "@/ui/core";
import { Live } from "@/ui/interactive";
import { Current, QueueList, UrgentRequests } from "./parts";

export const metadata = { title: "Queue" };

export default async function Queue() {
  const { actor } = await requireStaff();
  const { queue, urgent } = await withActor(actor, async (q) => ({
    queue: await todayQueue(q),
    urgent: await pendingUrgent(q),
  }));
  const waiting = queue.filter((e) => ["WAITING", "SKIPPED"].includes(e.status)),
    done = queue.filter((e) => ["COMPLETED", "CANCELLED"].includes(e.status));
  return (
    <Page
      title="Queue"
      lead={fmtDate(new Date())}
      action={
        <>
          <ButtonLink href="/waiting-room" target="_blank">
            <Tv size={18} />
            Waiting room screen
          </ButtonLink>
          <ButtonLink href="/doctor/patients">
            <UserPlus size={18} />
            Add patient
          </ButtonLink>
        </>
      }
    >
      <Live every={8000} />
      <UrgentRequests items={urgent} />
      <Current queue={queue} />
      <Card title={`Waiting (${waiting.length})`}>
        {waiting.length ? (
          <QueueList queue={waiting} busy={queue.some((e) => e.status === "CALLED")} />
        ) : (
          <Empty title="The waiting list is empty" />
        )}
      </Card>
      {done.length > 0 && (
        <Card title={`Finished (${done.length})`}>
          <QueueList queue={done} busy />
        </Card>
      )}
    </Page>
  );
}
