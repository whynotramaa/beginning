"use client";

import { useId, useState } from "react";

export function CodeInput({ label }: { label: string }) {
  const id = useId();
  const [code, setCode] = useState("");
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="relative grid grid-cols-6 gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            aria-hidden
            data-active={i === code.length || undefined}
            className="num grid h-13 place-items-center rounded-control border border-edge bg-canvas text-title font-medium transition-colors data-active:border-accent data-active:outline-3 data-active:outline-accent/20"
          >
            {code[i] && (
              <b key={code[i]} className="rise">
                {code[i]}
              </b>
            )}
          </span>
        ))}
        <input
          id={id}
          name="code"
          value={code}
          required
          pattern="\d{6}"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          className="absolute inset-0 h-full w-full cursor-text opacity-0"
          onChange={(e) => {
            const next = e.target.value.replace(/\D/g, "").slice(0, 6);
            const form = e.target.form;
            setCode(next);
            if (next.length === 6 && next !== code) setTimeout(() => form?.requestSubmit());
          }}
        />
      </div>
    </div>
  );
}
