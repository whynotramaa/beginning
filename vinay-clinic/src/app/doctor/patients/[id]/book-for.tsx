"use client";

import { useState } from "react";
import { en } from "@/messages/en";
import { ActionForm, Field, Hidden, RequestKey, Select, Submit, type Action } from "@/ui/form";
import { Sheet, useCloseSheet } from "@/ui/interactive";
import { SlotPicker } from "@/ui/slot-picker";

type Props = { patient: string; services: [string, string][]; action: Action };

function BookForm({ patient, services, action }: Props) {
  const [service, setService] = useState(services[0]?.[0] ?? "");
  const [slot, setSlot] = useState("");
  return (
    <ActionForm action={action} onDone={useCloseSheet()} className="grid gap-5">
      <RequestKey />
      <Hidden patient={patient} />
      <Select
        label="Service"
        name="service"
        options={services}
        value={service}
        onChange={(e) => setService(e.target.value)}
      />
      <SlotPicker service={service} text={en.book} lang="en" days={60} onPick={setSlot} />
      <Field label="Reason" hint="Optional" name="reason" maxLength={500} />
      <Submit disabled={!slot}>Book visit</Submit>
    </ActionForm>
  );
}

export const BookFor = (props: Props) => (
  <Sheet trigger="Book a visit" title="Book a visit" close="Close">
    <BookForm {...props} />
  </Sheet>
);
