import Link from "next/link";
import { ArrowRight } from "runeicons-react";
import type { Service } from "@/lib/clinic/booking";
import { npr } from "@/lib/format";
import { i18n } from "@/lib/i18n";

export async function ServiceCard({ service: s }: { service: Service }) {
  const { t, lang, pick } = await i18n();
  return (
    <Link href={`/patient/book?service=${s.id}`} className="card lift flex items-center gap-5">
      <span className="min-w-0 flex-1">
        <span className="block text-heading font-medium">{pick(s.name_en, s.name_ne)}</span>
        <span className="block text-ink2">{pick(s.description_en, s.description_ne)}</span>
        <span className="mt-1 block text-label text-ink3">
          {s.duration_minutes.toLocaleString(lang === "ne" ? "ne-NP" : "en-GB")} {t.services.minutes} ·{" "}
          {s.price_paisa ? npr(s.price_paisa) : t.services.free}
        </span>
      </span>
      <span className="text-ink3" title={t.services.bookThis}>
        <ArrowRight size={18} />
      </span>
    </Link>
  );
}
