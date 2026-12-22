"use client";

import { useEffect, useState } from "react";
import { fmtTime } from "@/lib/format";
import type { Messages } from "@/messages/en";
import { Digits } from "@/ui/interactive";

type State = { called: string | null; inside: string | null; waiting: string[]; updatedAt: string };

export function Board({ initial, text, lang }: { initial: State; text: Messages["waiting"]; lang: string }) {
  const [board, setBoard] = useState(initial);
  const [lost, setLost] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let failures = 0;
    const poll = async () => {
      try {
        const response = await fetch("/api/board");
        if (!response.ok) throw new Error();
        setBoard(await response.json());
        failures = 0;
      } catch {
        failures++;
      }
      setLost(failures > 0);
      timer = setTimeout(poll, Math.min(5000 * 2 ** failures, 60_000));
    };
    timer = setTimeout(poll, 5000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <main className="grid gap-6 lg:grid-cols-[1.6fr_1fr] lg:grid-rows-[1fr_auto]">
      <section className="card grid place-content-center justify-items-center gap-6 text-center" aria-live="polite">
        <h1 className="text-title text-ink2">{board.called ? text.title : text.empty}</h1>
        {board.called && (
          <p
            key={board.called}
            className="pulse rounded-card px-8 py-4 font-head font-semibold text-accent-text [font-size:clamp(3.5rem,14vw,11rem)]"
          >
            <Digits value={board.called} />
          </p>
        )}
        {board.inside && (
          <p className="text-title text-ink2">
            {text.inside} <span className="num font-semibold text-ink">{board.inside}</span>
          </p>
        )}
      </section>
      <section className="card">
        <h2 className="text-title">{text.next}</h2>
        <ol className="rows mt-6">
          {board.waiting.slice(0, 8).map((token, i) => (
            <li
              key={token}
              className={`rise num text-title font-semibold ${i ? "text-ink3" : ""}`}
              style={{ "--i": i } as React.CSSProperties}
            >
              {token}
            </li>
          ))}
        </ol>
      </section>
      <p className="text-label text-ink3 lg:col-span-2" suppressHydrationWarning>
        {lost ? text.offline : `${text.updated} ${fmtTime(board.updatedAt, lang)}`}
      </p>
    </main>
  );
}
