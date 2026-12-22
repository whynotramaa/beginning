import Link from "next/link";
import { ArrowRight } from "runeicons-react";
import { fmtDate, fmtTime } from "@/lib/format";
import { i18n } from "@/lib/i18n";
import type { nextTimes } from "@/lib/public";

export async function NextTimes({ times }: { times: Awaited<ReturnType<typeof nextTimes>> }) {
  const { t, lang } = await i18n();
  return (
    <section className="card grid gap-5 sm:p-8!" aria-labelledby="next-times">
      <div>
        <h2 id="next-times" className="text-heading">
          {t.home.nextTitle}
        </h2>
        {times && <p className="num mt-1 text-title font-semibold">{fmtDate(times.day, lang)}</p>}
      </div>
      {times ? (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {times.slots.map((slot, i) => (
              <Link
                key={slot}
                href={`/patient/book?${new URLSearchParams({ service: times.service, slot })}`}
                className="slot num grid h-16 place-items-center text-heading"
                style={{ "--i": i * 3 } as React.CSSProperties}
              >
                {fmtTime(slot, lang)}
              </Link>
            ))}
          </div>
          <Link href="/patient/book" className="btn justify-self-start" data-variant="soft">
            {t.home.moreTimes}
            <span className="nudge">
              <ArrowRight size={18} />
            </span>
          </Link>
        </>
      ) : (
        <p className="text-ink2">{t.home.noTimes}</p>
      )}
    </section>
  );
}
