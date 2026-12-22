import Link from "next/link";
import { i18n } from "@/lib/i18n";
import { RegisterForm } from "./register-form";

export const metadata = { title: "Create account" };

export default async function Register() {
  const { t, lang } = await i18n();
  return (
    <>
      <RegisterForm t={t.auth} lang={lang} />
      <p>
        {t.auth.hasAccount}{" "}
        <Link className="font-semibold underline" href="/login">
          {t.auth.signIn}
        </Link>
      </p>
    </>
  );
}
