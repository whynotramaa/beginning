import Link from "next/link";
import type { Appointment } from "@/lib/clinic/booking";
import { fmtTime, today } from "@/lib/format";
import { en } from "@/messages/en";
import { Avatar, Badge, type Tone } from "@/ui/core";
import { ActionForm, Hidden, HoldSubmit, Submit } from "@/ui/form";
import { Sheet } from "@/ui/interactive";
import { SlotPicker } from "@/ui/slot-picker";
import { cancelFor, giveToken, missed, moveFor } from "../daily";

const TONES: Record<string, Tone | undefined> = {
  BOOKED: "accent",
  CHECKED_IN: "good",
  IN_CONSULTATION: "good",
  NO_SHOW: "warn",
};

export const AppointmentRows = ({ visits }: { visits: Appointment[] }) => (
  <ul className="rows">
    {visits.map((v) => {
      const isToday = today(v.starts_at) === today(),
        open = v.status === "BOOKED";
      return (
        <li key={v.id} className="flex flex-wrap items-center gap-3">
          <span className="num w-20 font-semibold">{fmtTime(v.starts_at)}</span>
          <Avatar seed={v.patient_id} size={40} />
          <span className="min-w-40 flex-1">
            <Link href={`/doctor/patients/${v.patient_id}`} className="font-medium hover:underline">
              {v.patient_name}
            </Link>
            <span className="block text-label text-ink3">
              {v.name_en}
              {v.reason && `. ${v.reason}`}
            </span>
          </span>
          <Badge tone={TONES[v.status]}>{en.visits.status[v.status as "BOOKED"]}</Badge>
          {open && isToday && (
            <ActionForm action={giveToken}>
              <Hidden patient={v.patient_id} visit={v.id} />
              <Submit variant="soft">Check in</Submit>
            </ActionForm>
          )}
          {open && (
            <Sheet variant="ghost" trigger="Change" title={`${v.patient_name}, ${v.reference}`} close="Close">
              <ActionForm action={moveFor} className="grid gap-5">
                <Hidden visit={v.id} />
                <SlotPicker service={v.service_id} text={en.book} lang="en" days={60} />
                <Submit>Move visit</Submit>
              </ActionForm>
              <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
                <ActionForm action={cancelFor}>
                  <Hidden visit={v.id} />
                  <HoldSubmit hint="Keep holding">Hold to cancel visit</HoldSubmit>
                </ActionForm>
                {v.starts_at < new Date() && (
                  <ActionForm action={missed}>
                    <Hidden visit={v.id} />
                    <Submit variant="soft">Did not come</Submit>
                  </ActionForm>
                )}
              </div>
            </Sheet>
          )}
        </li>
      );
    })}
  </ul>
);
