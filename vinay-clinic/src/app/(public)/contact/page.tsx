import { ArrowUpRight } from "runeicons-react";
import { i18n } from "@/lib/i18n";
import { clinicInfo } from "@/lib/public";
import { Empty, Facts, Page } from "@/ui/core";

export const metadata = { title: "Contact" };

export default async function Contact() {
  const [{ t }, { profile: p }] = await Promise.all([i18n(), clinicInfo()]);
  const facts = [
    p.address && [t.contact.address, p.address],
    p.phone && [
      t.contact.phone,
      <a key="p" className="underline" href={`tel:${p.phone.replace(/[^\d+]/g, "")}`}>
        {p.phone}
      </a>,
    ],
    p.email && [
      t.contact.email,
      <a key="e" className="underline" href={`mailto:${p.email}`}>
        {p.email}
      </a>,
    ],
  ].filter(Boolean) as [string, React.ReactNode][];
  const map = p.map_url?.startsWith("https://") ? p.map_url : null;
  return (
    <Page title={t.contact.title}>
      <div className="card grid gap-6">
        {facts.length ? <Facts items={facts} /> : <Empty title={t.contact.pending} />}
        {map && (
          <div>
            <a className="btn" data-variant="soft" href={map} target="_blank" rel="noreferrer">
              {t.contact.directions}
              <ArrowUpRight size={16} />
            </a>
          </div>
        )}
      </div>
    </Page>
  );
}
