import { ChevronLeft, ChevronRight } from "runeicons-react";
import { listAppointments } from "@/lib/clinic/booking";
import { dayRange } from "@/lib/clinic/panchakarma";
import { withActor } from "@/lib/db";
import { addDays, fmtDate, today } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { ButtonLink, Card, Empty, Page } from "@/ui/core";
import { AppointmentRows } from "./rows";

export const metadata = { title: "Appointments" };

export default async function Appointments({
  searchParams,
}: {
  searchParams: Promise<{ day?: string; view?: string }>;
}) {
  const [{ actor }, query] = await Promise.all([requireStaff(), searchParams]);
  const day =
    /^\d{4}-\d{2}-\d{2}$/.test(query.day ?? "") && !Number.isNaN(Date.parse(query.day!)) ? query.day! : today();
  const span = query.view === "week" ? 7 : 1;
  const visits = await withActor(actor, (q) => listAppointments(q, dayRange(day, span)));
  const link = (d: string, view = query.view ?? "day") => `/doctor/appointments?day=${d}&view=${view}`;
  return (
    <Page title="Appointments" action={<ButtonLink href="/doctor/patients">Book for a patient</ButtonLink>}>
      <div className="flex flex-wrap items-center gap-2">
        <ButtonLink icon href={link(addDays(day, -span))} aria-label="Earlier">
          <ChevronLeft size={18} />
        </ButtonLink>
        <ButtonLink icon href={link(addDays(day, span))} aria-label="Later">
          <ChevronRight size={18} />
        </ButtonLink>
        <h2 className="mr-auto px-2 text-heading">
          {fmtDate(day)}
          {span > 1 && ` to ${fmtDate(addDays(day, 6))}`}
        </h2>
        {day !== today() && (
          <ButtonLink variant="ghost" href={link(today())}>
            Today
          </ButtonLink>
        )}
        <nav className="seg" aria-label="View">
          {["day", "week"].map((v) => (
            <a key={v} href={link(day, v)} aria-current={(span === 7) === (v === "week") ? "page" : undefined}>
              {v === "day" ? "Day" : "Week"}
            </a>
          ))}
        </nav>
      </div>
      {Array.from({ length: span }, (_, i) => addDays(day, i)).map((d) => {
        const list = visits.filter((v) => today(v.starts_at) === d);
        if (span > 1 && !list.length) return null;
        return (
          <Card key={d} title={span > 1 && `${fmtDate(d)} (${list.length})`}>
            {list.length ? <AppointmentRows visits={list} /> : <Empty title="No visits on this day" />}
          </Card>
        );
      })}
      {span > 1 && !visits.length && (
        <Card>
          <Empty title="No visits this week" />
        </Card>
      )}
    </Page>
  );
}
