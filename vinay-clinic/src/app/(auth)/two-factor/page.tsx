import { i18n } from "@/lib/i18n";
import { TwoFactorForm } from "./two-factor-form";

export const metadata = { title: "Enter code" };

export default async function TwoFactor() {
  const { t } = await i18n();
  return (
    <>
      <div>
        <h1 className="text-title">{t.auth.codeTitle}</h1>
        <p className="mt-1 text-ink2">{t.auth.codeLead}</p>
      </div>
      <TwoFactorForm t={t.auth} />
    </>
  );
}
