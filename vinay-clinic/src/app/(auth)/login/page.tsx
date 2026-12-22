import Link from "next/link";
import { i18n } from "@/lib/i18n";
import { LoginForm } from "./login-form";

export const metadata = { title: "Login" };

export default async function Login({ searchParams }: { searchParams: Promise<{ as?: string; next?: string }> }) {
  const [{ t }, { as, next }] = await Promise.all([i18n(), searchParams]);
  const doctor = as === "doctor";
  return (
    <>
      <div>
        <h1 className="text-title">{doctor ? t.auth.doctorLogin : t.auth.login}</h1>
        <p className="mt-1 text-ink2">{doctor ? t.auth.doctorLead : t.auth.loginLead}</p>
      </div>
      <LoginForm t={t.auth} next={next?.startsWith("/patient/") ? next : undefined} />
      <p className="flex flex-wrap justify-between gap-3">
        <Link className="underline" href="/forgot">
          {t.auth.forgot}
        </Link>
        {!doctor && (
          <span>
            {t.auth.noAccount}{" "}
            <Link className="font-semibold underline" href="/register">
              {t.auth.create}
            </Link>
          </span>
        )}
      </p>
    </>
  );
}
