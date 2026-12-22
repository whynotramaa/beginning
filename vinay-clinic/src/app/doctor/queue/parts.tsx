import type { ReactNode } from "react";
import type { Action, Entry, Urgent } from "@/lib/clinic/queue";
import { fmtTime, token } from "@/lib/format";
import { Avatar, Badge, ButtonLink, type Tone } from "@/ui/core";
import { ActionForm, Hidden, HoldSubmit, Submit } from "@/ui/form";
import { decide, moveEntry, next } from "../daily";

const STATUS: Record<string, [string, Tone?]> = {
  WAITING: ["Waiting"],
  CALLED: ["Called", "accent"],
  IN_CONSULTATION: ["With you", "good"],
  SKIPPED: ["Skipped", "warn"],
  COMPLETED: ["Done"],
  CANCELLED: ["Removed"],
};
export const QueueBadge = ({ status }: { status: string }) => (
  <Badge tone={STATUS[status]?.[1]}>{STATUS[status]?.[0] ?? status}</Badge>
);

const Move = ({
  entry,
  to,
  children,
  primary,
}: {
  entry: string;
  to: Action;
  children: ReactNode;
  primary?: boolean;
}) => (
  <ActionForm action={moveEntry} quiet>
    <Hidden entry={entry} to={to} />
    <Submit variant={primary ? "primary" : "soft"}>{children}</Submit>
  </ActionForm>
);

export function Current({ queue }: { queue: Entry[] }) {
  const now = queue.find((e) => e.status === "IN_CONSULTATION") ?? queue.find((e) => e.status === "CALLED");
  const waiting = queue.filter((e) => e.status === "WAITING").length;
  return (
    <section className="card flex flex-wrap items-center gap-5">
      {now ? (
        <>
          <Avatar seed={now.patient_id} size={72} />
          <div className="min-w-48 flex-1">
            <p className="flex items-center gap-2">
              <span className="num font-semibold text-accent-text">{token(now.token)}</span>
              <QueueBadge status={now.status} />
            </p>
            <p className="text-title font-head font-semibold">{now.patient_name}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {now.status === "CALLED" ? (
              <>
                <Move entry={now.id} to="skip">
                  Skip
                </Move>
                <Move entry={now.id} to="start" primary>
                  Start consultation
                </Move>
              </>
            ) : (
              <>
                <Move entry={now.id} to="complete">
                  End visit
                </Move>
                <ButtonLink variant="primary" href={`/doctor/consultations/${now.encounter_id}`}>
                  Open consultation
                </ButtonLink>
              </>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="min-w-48 flex-1">
            <p className="text-title font-head font-semibold">{waiting ? `${waiting} waiting` : "Nobody is waiting"}</p>
            <p className="text-ink2">
              {waiting ? "Call the next patient when you are ready." : "Check in a patient to give them a token."}
            </p>
          </div>
          {waiting > 0 ? (
            <ActionForm action={next} quiet>
              <Submit size="lg">Call next</Submit>
            </ActionForm>
          ) : (
            <ButtonLink href="/doctor/patients">Find a patient</ButtonLink>
          )}
        </>
      )}
    </section>
  );
}

export const UrgentRequests = ({ items }: { items: Urgent[] }) =>
  items.map((u) => (
    <section key={u.id} className="alert rise flex-wrap" data-tone="live">
      <div className="min-w-56 flex-1">
        <p className="font-semibold">
          {token(u.token)} {u.patient_name} asks to be seen sooner
        </p>
        <p>{u.reason}</p>
        <p className="text-label text-ink3">{fmtTime(u.created_at)}</p>
      </div>
      <ActionForm action={decide} className="flex flex-wrap gap-2">
        <Hidden id={u.id} />
        <Submit variant="soft" name="approve" value="no">
          Keep place
        </Submit>
        <Submit name="approve" value="yes">
          Move ahead
        </Submit>
      </ActionForm>
    </section>
  ));

export function QueueList({ queue, busy }: { queue: Entry[]; busy: boolean }) {
  return (
    <ul className="rows">
      {queue.map((e, i) => (
        <li key={e.id} className="rise flex flex-wrap items-center gap-3" style={{ "--i": i } as React.CSSProperties}>
          <span className="num w-20 font-semibold">{token(e.token)}</span>
          <Avatar seed={e.patient_id} size={40} />
          <span className="min-w-36 flex-1">
            <a href={`/doctor/patients/${e.patient_id}`} className="font-medium hover:underline">
              {e.patient_name}
            </a>
            <span className="block text-label text-ink3">
              In since {fmtTime(e.checked_in_at)}
              {!e.appointment_id && ", walk-in"}
            </span>
          </span>
          {e.urgent_at && <Badge tone="live">Priority</Badge>}
          <QueueBadge status={e.status} />
          {e.status === "WAITING" && !busy && (
            <Move entry={e.id} to="call">
              Call
            </Move>
          )}
          {e.status === "SKIPPED" && !busy && (
            <Move entry={e.id} to="recall">
              Call again
            </Move>
          )}
          {["WAITING", "SKIPPED"].includes(e.status) && (
            <ActionForm action={moveEntry}>
              <Hidden entry={e.id} to="cancel" />
              <HoldSubmit variant="ghost" size="sm" hint="Hold to remove">
                Remove
              </HoldSubmit>
            </ActionForm>
          )}
          {e.status === "COMPLETED" && e.encounter_id && (
            <ButtonLink href={`/doctor/consultations/${e.encounter_id}`} variant="ghost">
              Record
            </ButtonLink>
          )}
        </li>
      ))}
    </ul>
  );
}
