import Link from "next/link";
import { fmtDateTime } from "@/lib/format";
import { notice } from "@/lib/notices";

export type Notice = {
  id: string;
  kind: string;
  params: Record<string, string>;
  href: string;
  created_at: Date;
  read_at: Date | null;
};

export const NoticeList = ({ items, lang }: { items: Notice[]; lang: string }) => (
  <ul className="rows">
    {items.map((n) => {
      const text = notice(n.kind, n.params, lang);
      return (
        <li key={n.id}>
          <Link href={n.href} className="flex gap-3">
            <span className={`mt-2 size-2.5 shrink-0 rounded-full ${n.read_at ? "bg-s3" : "bg-accent"}`} />
            <span className="min-w-0">
              <span className="block font-semibold">{text.title}</span>
              <span className="block text-ink2">{text.body}</span>
              <span className="text-label text-ink3">{fmtDateTime(n.created_at, lang)}</span>
            </span>
          </Link>
        </li>
      );
    })}
  </ul>
);
