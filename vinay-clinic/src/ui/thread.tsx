"use client";

import { useEffect, useRef, useState } from "react";
import { Send } from "runeicons-react";
import { fmtDateTime } from "@/lib/format";
import type { Message } from "@/lib/clinic/messages";
import { ActionForm, Hidden, Submit, type Action } from "./form";

export function Thread({ messages, mine, lang }: { messages: Message[]; mine: "doctor" | "patient"; lang: string }) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [messages.length]);
  return (
    <div ref={list} className="max-h-[55dvh] overflow-y-auto overscroll-contain" tabIndex={0}>
      <ol className="grid gap-3">
        {messages.map((m) => {
          const own = m.from_doctor === (mine === "doctor");
          return (
            <li key={m.id}>
              <p className="bubble" data-mine={own || undefined}>
                {m.body}
              </p>
              <p className={`mt-1 text-label text-ink3 ${own ? "text-right" : ""}`}>
                {fmtDateTime(m.created_at, lang)}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function Composer({
  action,
  patient,
  label,
  send,
}: {
  action: Action;
  patient: string;
  label: string;
  send: string;
}) {
  const [body, setBody] = useState("");
  return (
    <ActionForm action={action} quiet onDone={() => setBody("")} className="flex flex-wrap items-end gap-2">
      <Hidden patient={patient} />
      <textarea
        name="body"
        aria-label={label}
        placeholder={label}
        required
        maxLength={2000}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        className="input min-h-[52px] flex-1"
        rows={1}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit();
        }}
      />
      <Submit icon aria-label={send} disabled={!body.trim()}>
        <Send size={20} />
      </Submit>
    </ActionForm>
  );
}
