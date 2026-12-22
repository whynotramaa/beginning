import { i18n } from "@/lib/i18n";
import { clinicInfo } from "@/lib/public";
import { Facts, Page } from "@/ui/core";

export const metadata = { title: "About" };

export default async function About() {
  const [{ t, pick }, { profile }] = await Promise.all([i18n(), clinicInfo()]);
  const about = pick(profile.about_en ?? "", profile.about_ne ?? "") || t.about.fallback;
  return (
    <Page title={t.about.title}>
      <p className="max-w-2xl whitespace-pre-line text-heading text-ink2">{about}</p>
      <h2 className="mt-8 text-title">{t.about.approach}</h2>
      <div className="grid gap-x-10 md:grid-cols-3">
        {t.about.points.map(([title, text]) => (
          <div key={title} className="grid content-start gap-2 border-t border-line py-5">
            <h3 className="text-heading">{title}</h3>
            <p className="text-ink2">{text}</p>
          </div>
        ))}
      </div>
      {profile.clinic_registration && (
        <div className="card">
          <Facts items={[[t.about.registration, profile.clinic_registration]]} />
        </div>
      )}
    </Page>
  );
}
