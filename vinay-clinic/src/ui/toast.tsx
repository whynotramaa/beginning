"use client";

import { useEffect, useState } from "react";
import { CircleCheck } from "runeicons-react";

type Note = { id: number; text: string };
let push: ((text: string) => void) | undefined;
let next = 0;
export const toast = (text: string) => push?.(text);

export function Toaster() {
  const [note, setNote] = useState<Note | null>(null);
  useEffect(() => {
    push = (text) => setNote({ id: ++next, text });
    return () => {
      push = undefined;
    };
  }, []);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 3200);
    return () => clearTimeout(timer);
  }, [note]);
  return (
    <div className="toaster" role="status">
      {note && (
        <div key={note.id} className="toast">
          <CircleCheck size={20} />
          <span className="font-medium">{note.text}</span>
        </div>
      )}
    </div>
  );
}
