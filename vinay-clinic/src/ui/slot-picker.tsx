"use client";

import { useEffect, useState } from "react";
import { addDays, fmtTime, today } from "@/lib/format";
import type { Messages } from "@/messages/en";
import { Button } from "./core";

type Props = {
  service: string;
  text: Messages["book"];
  lang: string;
  days?: number;
  initial?: string;
  onPick?: (slot: string) => void;
};

export function SlotPicker({ service, text, lang, days = 30, initial, onPick }: Props) {
  const [day, setDay] = useState(() =>
    initial && !Number.isNaN(Date.parse(initial)) && initial > new Date().toISOString()
      ? today(new Date(initial))
      : today(),
  );
  const [slots, setSlots] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const [slot, setSlot] = useState("");
  const choose = (value: string) => {
    setSlot(value);
    onPick?.(value);
  };

  useEffect(() => {
    const request = new AbortController();
    setSlots(null);
    setError("");
    choose("");
    fetch(`/api/slots?${new URLSearchParams({ day, service })}`, { signal: request.signal })
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) return setError(body.error);
        setSlots(body);
        if (initial && body.includes(initial)) choose(initial);
      })
      .catch(() => {
        if (!request.signal.aborted) setError(text.offline);
      });
    return () => request.abort();
  }, [day, service]);

  const name = (d: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(lang === "ne" ? "ne-NP" : "en-GB", { timeZone: "UTC", ...options }).format(
      new Date(`${d}T00:00:00Z`),
    );
  return (
    <div className="grid gap-6">
      <fieldset className="min-w-0">
        <legend className="mb-2 font-medium text-ink2">{text.day}</legend>
        <div className="days">
          {Array.from({ length: days + 1 }, (_, i) => addDays(today(), i)).map((d) => (
            <button
              key={d}
              type="button"
              className="day"
              aria-pressed={d === day}
              aria-label={name(d, { weekday: "long", day: "numeric", month: "long" })}
              onClick={() => setDay(d)}
            >
              <span className="text-label">{name(d, { weekday: "short" })}</span>
              <span className="num text-heading font-semibold">{name(d, { day: "numeric" })}</span>
              <span className="text-label">{name(d, { month: "short" })}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="min-w-0" aria-live="polite">
        <legend className="mb-2 font-medium text-ink2">{text.time}</legend>
        {error ? (
          <p className="text-live">{error}</p>
        ) : !slots ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" aria-label={text.loading}>
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} className="skel h-12" />
            ))}
          </div>
        ) : slots.length ? (
          <div key={day} className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {slots.map((s, i) => (
              <button
                key={s}
                type="button"
                className="slot num"
                style={{ "--i": i } as React.CSSProperties}
                aria-pressed={s === slot}
                onClick={() => choose(s)}
              >
                {fmtTime(s, lang)}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            <p>{text.none}</p>
            <Button size="sm" onClick={() => setDay(addDays(day, 1))}>
              {text.nextDay}
            </Button>
          </div>
        )}
      </fieldset>
      <input type="hidden" name="slot" value={slot} />
    </div>
  );
}
