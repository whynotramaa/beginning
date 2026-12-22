import { ArrowRight, ChevronDown } from "runeicons-react";
import { brand } from "@/lib/brand";
import type { Service } from "@/lib/clinic/booking";
import { at, fmtTime, npr, today, weekday } from "@/lib/format";
import { i18n } from "@/lib/i18n";
import { clinicInfo, nextTimes } from "@/lib/public";
import { Badge, ButtonLink } from "@/ui/core";
import { NextTimes } from "./next-times";
import { ServiceCard } from "./service-card";

export default async function Home() {
  const [{ t, lang, pick }, info, times] = await Promise.all([i18n(), clinicInfo(), nextTimes()]);
  const day = today(),
    now = new Date();
  const span = (h: { opens: string; closes: string }) =>
    `${fmtTime(at(day, h.opens), lang)} - ${fmtTime(at(day, h.closes), lang)}`;
  const isOpen = info.hours.some(
    (h) => h.weekday === weekday(day) && at(day, h.opens) <= now && now < at(day, h.closes),
  );
  const week = Array.from({ length: 7 }, (_, d) => ({
    from: d,
    to: d,
    spans: info.hours.filter((h) => h.weekday === d).map(span),
  })).reduce<{ from: number; to: number; spans: string[] }[]>((groups, d) => {
    const last = groups.at(-1);
    if (last?.spans.join() === d.spans.join()) last.to = d.to;
    else groups.push(d);
    return groups;
  }, []);
  const dayName = (d: number) =>
    new Intl.DateTimeFormat(lang === "ne" ? "ne-NP" : "en-GB", { weekday: "long", timeZone: "UTC" }).format(
      new Date(Date.UTC(2023, 0, 1 + d)),
    );
  return (
    <div className="grid gap-16 sm:gap-24">
      <section className="grid items-center gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
        <div className="grid gap-5">
          <p className="rise font-medium text-accent-text">{pick(brand.en, brand.ne)}</p>
          <h1 className="rise text-display">{t.home.title}</h1>
          <p className="rise max-w-lg text-heading text-ink2" style={{ "--i": 1 } as React.CSSProperties}>
            {t.home.lead}
          </p>
          <div className="rise mt-2 flex flex-wrap gap-3" style={{ "--i": 2 } as React.CSSProperties}>
            <ButtonLink href="/patient/book" variant="primary" size="lg">
              {t.nav.book}
              <span className="nudge">
                <ArrowRight size={20} />
              </span>
            </ButtonLink>
            <ButtonLink href="/services" size="lg">
              {t.home.second}
            </ButtonLink>
          </div>
        </div>
        <NextTimes times={times} />
      </section>

      <section>
        <h2 className="text-title">{t.home.stepsTitle}</h2>
        <ol className="mt-6 grid gap-x-10 md:grid-cols-3">
          {t.home.steps.map(([title, text], i) => (
            <li key={title} className="grid content-start gap-2 border-t border-line py-5">
              <span className="num text-title font-semibold text-accent-text" aria-hidden>
                {i + 1}
              </span>
              <h3 className="text-heading">{title}</h3>
              <p className="text-ink2">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {info.services.length > 0 && (
        <section>
          <h2 className="text-title">{t.home.servicesTitle}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {info.services.slice(0, 4).map((s) => (
              <ServiceCard key={s.id} service={s as Service} />
            ))}
          </div>
        </section>
      )}

      {info.packages.map((p) => (
        <section key={p.id} className="card grid gap-6 md:grid-cols-2">
          <div className="grid content-start gap-2">
            <h2 className="text-title">{pick(p.name_en, p.name_ne)}</h2>
            <p className="num text-title font-semibold text-accent-text">{npr(p.price_paisa)}</p>
            <p className="text-ink2">{pick(p.terms_en, p.terms_ne)}</p>
          </div>
          <ul className="rows">
            {p.benefits.map((b) => (
              <li key={b.id} className="flex justify-between gap-4">
                <span>{pick(b.name_en, b.name_ne)}</span>
                <span className="text-ink3">{b.uses ?? t.packages.unlimited}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section className="grid gap-12 lg:grid-cols-2">
        <div>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-title">{t.home.hours}</h2>
            <Badge tone={isOpen ? "good" : undefined}>{isOpen ? t.home.openNow : t.home.closedNow}</Badge>
          </div>
          <dl className="card rows">
            {week.map((g) => (
              <div key={g.from} className="flex justify-between gap-4">
                <dt>
                  {g.to - g.from === 6 ? t.home.everyDay : dayName(g.from)}
                  {g.to - g.from < 6 && g.to > g.from && ` - ${dayName(g.to)}`}
                </dt>
                <dd className="num text-right font-semibold">
                  {g.spans.length
                    ? g.spans.map((s) => (
                        <span key={s} className="block">
                          {s}
                        </span>
                      ))
                    : t.home.closed}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h2 className="mb-4 text-title">{t.home.faqTitle}</h2>
          <div className="card rows">
            {t.home.faq.map(([q, a]) => (
              <details key={q} className="more" name="faq">
                <summary>
                  {q}
                  <span className="chev">
                    <ChevronDown size={20} />
                  </span>
                </summary>
                <p className="pb-3 text-ink2">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
