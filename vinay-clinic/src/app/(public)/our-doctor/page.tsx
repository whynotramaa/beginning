import { i18n } from "@/lib/i18n";
import { clinicInfo } from "@/lib/public";
import { Avatar, ButtonLink, Empty, Facts, Page } from "@/ui/core";

export const metadata = { title: "Doctor" };

export default async function Doctor() {
  const [{ t }, { profile: p }] = await Promise.all([i18n(), clinicInfo()]);
  const facts = (
    [
      [t.doctor.role, p.doctor_designation],
      [t.doctor.qualification, p.doctor_qualification],
      [t.doctor.registration, p.doctor_registration],
    ] as [string, string | undefined][]
  ).filter(([, v]) => v);
  return (
    <Page title={t.doctor.title}>
      {p.doctor_name ? (
        <div className="card flex flex-wrap items-center gap-6">
          <Avatar seed={p.doctor_name} size={120} />
          <div className="grid min-w-64 flex-1 gap-5">
            <h2 className="text-title">{p.doctor_name}</h2>
            {facts.length > 0 && <Facts items={facts} />}
            <div>
              <ButtonLink href="/patient/book" variant="primary">
                {t.nav.book}
              </ButtonLink>
            </div>
          </div>
        </div>
      ) : (
        <div className="card">
          <Empty title={t.doctor.pending} />
        </div>
      )}
    </Page>
  );
}
