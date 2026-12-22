import { FileDown } from "runeicons-react";

export const DocumentLink = ({ id, name, detail }: { id: string; name: string; detail: string }) => (
  <a href={`/api/documents/${id}`} className="flex min-w-48 flex-1 items-center gap-3">
    <span className="text-ink3">
      <FileDown size={22} />
    </span>
    <span className="min-w-0">
      <span className="block truncate font-semibold">{name}</span>
      <span className="text-label text-ink3">{detail}</span>
    </span>
  </a>
);
