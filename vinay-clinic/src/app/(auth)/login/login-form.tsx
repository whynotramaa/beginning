"use client";

import { authClient } from "@/lib/auth-client";
import { Field } from "@/ui/form";
import { AuthForm, Password, authError, text, type AuthText } from "../auth-form";

export function LoginForm({ t, next = "/go" }: { t: AuthText; next?: string }) {
  return (
    <AuthForm
      label={t.signIn}
      submit={async (data) => {
        const { data: done, error } = await authClient.signIn.email({
          email: text(data, "id"),
          password: String(data.get("password")),
          callbackURL: "/go",
        });
        if (error) return authError(error, t);
        location.assign("twoFactorRedirect" in done && done.twoFactorRedirect ? "/two-factor" : next);
      }}
    >
      <Field label={t.id} name="id" required autoComplete="username" autoCapitalize="none" spellCheck={false} />
      <Password t={t} />
    </AuthForm>
  );
}
