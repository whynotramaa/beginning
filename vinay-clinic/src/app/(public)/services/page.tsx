import type { Service } from "@/lib/clinic/booking";
import { i18n } from "@/lib/i18n";
import { clinicInfo } from "@/lib/public";
import { Empty, Page } from "@/ui/core";
import { ServiceCard } from "../service-card";

export const metadata = { title: "Services" };

export default async function Services() {
  const [{ t }, { services }] = await Promise.all([i18n(), clinicInfo()]);
  return (
    <Page title={t.services.title} lead={t.services.lead}>
      {services.length ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {services.map((s) => (
            <ServiceCard key={s.id} service={s as Service} />
          ))}
        </div>
      ) : (
        <Empty title={t.services.none} />
      )}
    </Page>
  );
}
