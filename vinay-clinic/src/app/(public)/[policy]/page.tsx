import { notFound } from "next/navigation";
import { i18n } from "@/lib/i18n";
import { Page } from "@/ui/core";
import { POLICIES, POLICY_TEXT, type Policy } from "./policies";

export default async function PolicyPage({ params }: { params: Promise<{ policy: string }> }) {
  const policy = (await params).policy as Policy;
  if (!POLICIES.includes(policy)) notFound();
  const { t, lang } = await i18n();
  return (
    <Page title={t.footer[policy]}>
      <div className="rows max-w-2xl">
        {POLICY_TEXT[policy][lang].map(([title, text]) => (
          <section key={title}>
            <h2 className="text-heading">{title}</h2>
            <p className="mt-1 text-ink2">{text}</p>
          </section>
        ))}
      </div>
    </Page>
  );
}
