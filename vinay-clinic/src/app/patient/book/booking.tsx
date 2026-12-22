"use client";

import { useState, type ReactNode } from "react";
import { fmtDateTime } from "@/lib/format";
import type { Messages } from "@/messages/en";
import { ActionForm, Area, Hidden, RequestKey, Submit } from "@/ui/form";
import { SlotPicker } from "@/ui/slot-picker";
import { bookVisit, moveVisit } from "../actions";

type Choice = { id: string; name: string; detail?: string; art?: ReactNode };

function Choices({
  name,
  legend,
  items,
  value,
  onChange,
}: {
  name: string;
  legend: string;
  items: Choice[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 font-medium text-ink2">{legend}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((i) => (
          <label
            key={i.id}
            className="card flex cursor-pointer items-center gap-4 p-4 transition-colors has-checked:border-accent-text has-focus-visible:outline-2"
          >
            {i.art}
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{i.name}</span>
              {i.detail && <span className="text-label text-ink3">{i.detail}</span>}
            </span>
            <input
              type="radio"
              className="tick"
              name={name}
              value={i.id}
              checked={i.id === value}
              onChange={() => onChange(i.id)}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Booking({
  people,
  services,
  patient,
  service,
  visit,
  initialSlot,
  days,
  text,
  lang,
}: {
  people: Choice[];
  services: Choice[];
  patient: string;
  service: string;
  visit?: string;
  initialSlot?: string;
  days: number;
  text: Messages["book"];
  lang: string;
}) {
  const [who, setWho] = useState(patient);
  const [what, setWhat] = useState(service);
  const [slot, setSlot] = useState("");
  return (
    <ActionForm action={visit ? moveVisit : bookVisit} quiet className="grid gap-8">
      {visit ? (
        <Hidden visit={visit} />
      ) : (
        <>
          <RequestKey />
          {people.length > 1 ? (
            <Choices name="patient" legend={text.who} items={people} value={who} onChange={setWho} />
          ) : (
            <Hidden patient={who} />
          )}
          <Choices name="service" legend={text.service} items={services} value={what} onChange={setWhat} />
        </>
      )}
      <SlotPicker service={what} text={text} lang={lang} days={days} initial={initialSlot} onPick={setSlot} />
      {!visit && <Area label={text.reason} hint={text.reasonHint} name="reason" maxLength={500} />}
      {slot && (
        <div className="rise sticky bottom-24 z-20 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-s1 p-3 pl-5 md:bottom-4">
          <p className="min-w-0">
            <span className="block text-label text-ink3">{people.find((p) => p.id === who)?.name}</span>
            <span key={slot} className="rise block font-semibold">
              {fmtDateTime(slot, lang)}
            </span>
          </p>
          <Submit>{visit ? text.moveConfirm : text.confirm}</Submit>
        </div>
      )}
    </ActionForm>
  );
}
