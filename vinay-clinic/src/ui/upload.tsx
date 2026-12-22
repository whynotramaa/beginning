"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CloudUpload } from "runeicons-react";
import type { Messages } from "@/messages/en";
import { toast } from "./toast";

export function Upload({ patient, t }: { patient: string; t: Messages["documents"] }) {
  const router = useRouter();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const send = (file?: File) => {
    if (!file) return;
    setError("");
    setProgress(0);
    const data = new FormData();
    data.set("patient", patient);
    data.set("file", file);
    const request = new XMLHttpRequest();
    request.responseType = "json";
    request.upload.onprogress = (e) => setProgress(e.loaded / e.total);
    request.onloadend = () => {
      setProgress(null);
      if (request.status !== 200) return setError(request.response?.error ?? t.limit);
      toast(t.RECEIVED);
      router.refresh();
    };
    request.open("POST", "/api/documents");
    request.send(data);
  };
  return (
    <div>
      <label
        data-over={over || undefined}
        className="relative grid cursor-pointer justify-items-center gap-2 overflow-hidden rounded-card border-2 border-dashed border-line p-8 text-center transition-colors hover:border-ink3 has-focus-visible:border-ink data-over:border-accent-text"
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          send(e.dataTransfer.files[0]);
        }}
      >
        <span className="text-accent-text">
          <CloudUpload size={32} />
        </span>
        <span className="font-semibold">
          {progress === null ? t.drop : `${t.uploading} ${Math.round(progress * 100)}%`}
        </span>
        <span className="text-label text-ink3">{t.limit}</span>
        <input
          type="file"
          className="sr-only"
          accept="application/pdf,image/jpeg,image/png"
          disabled={progress !== null}
          onChange={(e) => {
            send(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {progress !== null && (
          <span
            className="absolute inset-x-0 bottom-0 h-1.5 origin-left bg-accent transition-transform"
            style={{ transform: `scaleX(${progress})` }}
          />
        )}
      </label>
      {error && (
        <p role="alert" className="mt-3 text-live">
          {error}
        </p>
      )}
    </div>
  );
}
