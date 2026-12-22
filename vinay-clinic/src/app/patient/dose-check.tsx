"use client";

import { startTransition, useOptimistic, useState } from "react";
import type { Messages } from "@/messages/en";
import { Burst } from "@/ui/interactive";
import { toast } from "@/ui/toast";
import { markDose } from "./actions";

type Key = { patient: string; encounter: string; revision: number; item: number; slot: string };

export function DoseCheck({
  dose,
  taken,
  text,
  missable,
}: {
  dose: Key;
  taken: boolean | null;
  text: Messages["medicine"];
  missable: boolean;
}) {
  const [shown, show] = useOptimistic(taken);
  const [bursts, setBursts] = useState(0);
  const mark = (value: boolean) =>
    startTransition(async () => {
      show(value);
      if (value) {
        setBursts((n) => n + 1);
        navigator.vibrate?.(10);
      }
      const data = new FormData();
      for (const [k, v] of Object.entries({ ...dose, taken: value })) data.set(k, String(v));
      const result = await markDose(null, data);
      if (result?.error) toast(result.error);
    });
  return (
    <div className="flex shrink-0 items-center gap-2">
      {missable && shown !== true && (
        <button
          type="button"
          className="btn"
          data-size="sm"
          data-variant={shown === false ? "danger" : "ghost"}
          aria-pressed={shown === false}
          onClick={() => mark(false)}
        >
          {text.skip}
        </button>
      )}
      <label className="relative flex size-(--control) items-center justify-end">
        <span className="sr-only">{text.take}</span>
        <input
          type="checkbox"
          className="tick size-7!"
          checked={shown === true}
          onChange={(e) => mark(e.target.checked)}
        />
        {bursts > 0 && shown && <Burst key={bursts} />}
      </label>
    </div>
  );
}
