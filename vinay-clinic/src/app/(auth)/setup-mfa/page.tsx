import { redirect } from "next/navigation";
import { i18n } from "@/lib/i18n";
import { requireUser } from "@/lib/session";
import { MfaSetup } from "./setup";

export const metadata = { title: "Protect your account" };

export default async function SetupMfa() {
  const [s, { t }] = await Promise.all([requireUser(), i18n()]);
  if (!s.staff || s.user.twoFactorEnabled) redirect("/go");
  return (
    <>
      <div>
        <h1 className="text-title">Protect your account</h1>
        <p className="mt-1 text-ink2">Patient records need a second step at sign-in. Confirm your password to start.</p>
      </div>
      <MfaSetup t={t.auth} />
    </>
  );
}
