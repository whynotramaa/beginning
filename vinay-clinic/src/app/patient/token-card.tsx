import { fmtTime } from "@/lib/format";
import type { LiveToken } from "@/lib/clinic/queue";
import { fill } from "@/lib/i18n";
import type { Messages } from "@/messages/en";
import { Alert } from "@/ui/core";
import { ActionForm, Area, Hidden, Submit } from "@/ui/form";
import { Digits, Sheet } from "@/ui/interactive";
import { askPriority } from "./actions";

export function TokenCard({ token, t, lang }: { token: LiveToken; t: Messages; lang: string }) {
  const waiting = token.status === "WAITING";
  const line = { CALLED: t.patient.called, IN_CONSULTATION: t.patient.inside, SKIPPED: t.patient.skipped }[
    token.status
  ];
  return (
    <section className="card grid gap-5" aria-live="polite">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-ink2">{t.patient.token}</p>
          <p
            className={`text-display font-semibold text-accent-text ${token.status === "CALLED" ? "pulse w-fit rounded-control" : ""}`}
          >
            <Digits value={token.token} />
          </p>
        </div>
        {waiting && token.ahead > 0 && (
          <p className="text-right">
            <span className="text-title font-semibold">
              <Digits value={token.ahead} />
            </span>
            <span className="block text-ink2">{t.patient.ahead}</span>
          </p>
        )}
        {waiting && token.ahead === 0 && <p className="text-heading font-head font-semibold">{t.patient.next}</p>}
        {line && <p className="text-heading font-head font-semibold">{line}</p>}
      </div>
      {waiting && (
        <>
          <div className="flex gap-1.5" aria-hidden>
            {Array.from({ length: Math.min(token.ahead, 12) + 1 }, (_, i) => (
              <span
                key={token.ahead - i}
                className={`rise h-2 flex-1 rounded-full ${i === Math.min(token.ahead, 12) ? "bg-accent" : "bg-s3"}`}
              />
            ))}
          </div>
          <p className="text-ink2">
            {token.waitMinutes
              ? fill(t.patient.wait, { a: token.waitMinutes[0], b: token.waitMinutes[1] })
              : t.patient.noWait}{" "}
            <span className="text-ink3">
              {t.patient.updated} {fmtTime(token.updatedAt, lang)}
            </span>
          </p>
        </>
      )}
      {token.urgent ? (
        <Alert tone={token.urgent === "APPROVED" ? "good" : "warn"} title={t.patient[`urgent${token.urgent}`]} />
      ) : (
        waiting && (
          <div>
            <Sheet trigger={t.patient.urgent} title={t.patient.urgent} close={t.common.close}>
              <ActionForm action={askPriority} className="grid gap-4">
                <Hidden entry={token.entryId} />
                <p className="text-ink2">{t.patient.urgentLead}</p>
                <Area label={t.patient.urgentReason} name="reason" required minLength={3} maxLength={1000} />
                <Submit>{t.patient.urgentSend}</Submit>
              </ActionForm>
            </Sheet>
          </div>
        )
      )}
    </section>
  );
}
