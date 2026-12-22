import { CircleAlert } from "runeicons-react";
import { i18n } from "@/lib/i18n";
import { Alert, ButtonLink } from "@/ui/core";
import { ResetForm } from "./reset-form";

export const metadata = { title: "New password", referrer: "no-referrer" };

export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const [{ t }, { token }] = await Promise.all([i18n(), searchParams]);
  return (
    <>
      <h1 className="text-title">{t.auth.newTitle}</h1>
      {token ? (
        <ResetForm t={t.auth} token={token} />
      ) : (
        <>
          <Alert tone="live" icon={<CircleAlert size={18} />} title={t.auth.badLink} />
          <ButtonLink href="/forgot">{t.auth.again}</ButtonLink>
        </>
      )}
    </>
  );
}
