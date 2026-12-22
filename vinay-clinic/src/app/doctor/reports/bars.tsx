import { fmtDate } from "@/lib/format";

export function Bars({ days }: { days: { day: string; patients: number }[] }) {
  const max = Math.max(...days.map((d) => d.patients), 1);
  return (
    <figure>
      <div
        className="flex h-44 items-end gap-0.5 border-b border-line"
        role="img"
        aria-label={`Patients per day. Highest ${max}, total ${days.reduce((s, d) => s + d.patients, 0)}.`}
      >
        {days.map((d, i) => (
          <div key={d.day} className="group relative flex h-full flex-1 items-end justify-center">
            <span
              className="rise w-full max-w-10 rounded-t-[4px] bg-accent transition-opacity group-hover:opacity-70"
              style={{ height: `${(d.patients / max) * 100}%`, "--i": Math.min(i, 20) } as React.CSSProperties}
            />
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-control bg-ink px-3 py-1 text-label text-canvas group-hover:block">
              {fmtDate(d.day)}: {d.patients}
            </span>
          </div>
        ))}
      </div>
      <figcaption className="mt-2 flex justify-between text-label text-ink3">
        <span>{fmtDate(days[0]!.day)}</span>
        <span>Highest day: {max}</span>
        <span>{fmtDate(days.at(-1)!.day)}</span>
      </figcaption>
    </figure>
  );
}
