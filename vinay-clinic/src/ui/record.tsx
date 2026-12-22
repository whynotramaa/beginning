import { brand } from "@/lib/brand";
import type { ReleasedRecord } from "@/lib/clinic/encounters";
import type { ProfileKey } from "@/lib/clinic/settings";
import { ageFrom, fmtDate } from "@/lib/format";
import type { Messages } from "@/messages/en";
import { Mark } from "./art";
import { Alert, Facts } from "./core";
import { doseText, mealText, timesText } from "./medicine";

export function RecordSheet({
  record: r,
  profile,
  t,
  lang,
}: {
  record: ReleasedRecord;
  profile: Partial<Record<ProfileKey, string>>;
  t: Messages;
  lang: string;
}) {
  const c = r.content,
    m = t.medicine;
  const age = ageFrom(r.dob);
  const notes = (
    [
      [t.records.symptoms, c.symptoms],
      [t.records.assessment, c.assessment],
      [t.records.explanation, c.explanation],
    ] as const
  ).filter(([, v]) => v);
  const advice = (
    [
      [t.records.diet, c.diet],
      [t.records.lifestyle, c.lifestyle],
    ] as const
  ).filter(([, v]) => v);
  return (
    <article className="card grid gap-7">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div className="flex items-center gap-3">
          <Mark size={48} />
          <div>
            <p className="font-head text-heading font-semibold">{lang === "ne" ? brand.ne : brand.en}</p>
            {profile.address && <p className="text-label">{profile.address}</p>}
            {profile.phone && <p className="text-label">{profile.phone}</p>}
          </div>
        </div>
        <div className="sm:text-right">
          <p className="font-semibold">{profile.doctor_name ?? r.doctor_name}</p>
          {profile.doctor_qualification && <p className="text-label">{profile.doctor_qualification}</p>}
          {profile.doctor_registration && <p className="text-label">{profile.doctor_registration}</p>}
        </div>
      </header>
      {r.revision > 1 && (
        <Alert tone="warn" title={`${t.records.corrected} (${t.records.version} ${r.revision})`}>
          {r.amendment_reason}
        </Alert>
      )}
      <Facts
        items={[
          [t.records.patient, r.full_name],
          [t.records.number, `#${r.code}`],
          ...(age === null ? [] : [[t.records.age, `${age} ${t.person.years}`] as [string, string]]),
          [t.records.date, fmtDate(r.visit_date, lang)],
        ]}
      />
      {notes.map(([label, text]) => (
        <section key={label} className="keep">
          <h2 className="text-heading">{label}</h2>
          <p className="mt-1 whitespace-pre-line">{text}</p>
        </section>
      ))}
      {c.items.length > 0 && (
        <section>
          <h2 className="mb-3 text-heading">{t.records.medicines}</h2>
          <table className="data-table hidden sm:table print:table">
            <thead>
              <tr>
                <th>{m.name}</th>
                <th>{m.dose}</th>
                <th>{m.when}</th>
                <th>{m.duration}</th>
              </tr>
            </thead>
            <tbody>
              {c.items.map((i, n) => (
                <tr key={n}>
                  <td>
                    <b className="font-semibold">{i.name}</b> {i.strength}
                    <span className="block text-label text-ink2">
                      {i.formulation}
                      {i.route && ` · ${i.route}`}
                    </span>
                  </td>
                  <td>
                    {doseText(i)}
                    {i.quantity && (
                      <span className="block text-label text-ink2">
                        {m.quantity}: {i.quantity}
                      </span>
                    )}
                  </td>
                  <td>
                    {timesText(i, m)}
                    <span className="block text-label text-ink2">
                      {mealText(i, m)}
                      {i.anupana && ` ${m.anupana}: ${i.anupana}`}
                    </span>
                    {i.instructions && <span className="block text-label">{i.instructions}</span>}
                  </td>
                  <td className="num whitespace-nowrap">
                    {i.days} {m.days}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="rows sm:hidden print:hidden">
            {c.items.map((i, n) => (
              <li key={n}>
                <p className="font-semibold">
                  {i.name} <span className="font-normal text-ink2">{i.strength}</span>
                </p>
                <p>{[doseText(i), timesText(i, m), mealText(i, m)].filter(Boolean).join(" · ")}</p>
                <p className="text-ink2">
                  {i.days} {m.days}
                  {i.anupana && ` · ${m.anupana}: ${i.anupana}`}
                </p>
                {i.instructions && <p>{i.instructions}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {advice.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2">
          {advice.map(([label, text]) => (
            <section key={label} className="keep">
              <h2 className="text-heading">{label}</h2>
              <p className="mt-1 whitespace-pre-line">{text}</p>
            </section>
          ))}
        </div>
      )}
      {c.follow_up.due_on && (
        <section className="keep">
          <h2 className="text-heading">{t.records.followUp}</h2>
          <p className="num mt-1 font-semibold">{fmtDate(c.follow_up.due_on, lang)}</p>
          {c.follow_up.note && <p>{c.follow_up.note}</p>}
        </section>
      )}
      <footer className="border-t border-line pt-4 text-label text-ink3">
        {fmtDate(r.released_at, lang)} · {t.records.version} {r.revision} · {r.encounter_id.slice(0, 8).toUpperCase()}.{" "}
        {t.records.notSigned}
      </footer>
    </article>
  );
}
