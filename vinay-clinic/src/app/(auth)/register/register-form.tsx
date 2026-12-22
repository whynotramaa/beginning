"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { normalizePhone } from "@/lib/format";
import { Field } from "@/ui/form";
import { AuthForm, Password, authError, text, type AuthText } from "../auth-form";
import { Sent } from "../sent";

export function RegisterForm({ t, lang }: { t: AuthText; lang: string }) {
  const [sent, setSent] = useState(false);
  if (sent) return <Sent t={t} />;
  return (
    <>
      <div>
        <h1 className="text-title">{t.register}</h1>
        <p className="mt-1 text-ink2">{t.registerLead}</p>
      </div>
      <AuthForm
        label={t.create}
        submit={async (data) => {
          const { error } = await authClient.signUp.email({
            name: text(data, "name"),
            email: text(data, "email"),
            password: String(data.get("password")),
            phone: text(data, "phone"),
            language: lang,
            callbackURL: "/go",
          });
          if (error) return authError(error, t);
          setSent(true);
        }}
      >
        <Field label={t.name} name="name" required minLength={2} maxLength={120} autoComplete="name" />
        <Field
          label={t.phone}
          name="phone"
          type="tel"
          required
          autoComplete="tel"
          placeholder="98XXXXXXXX"
          onInput={(e) => e.currentTarget.setCustomValidity(normalizePhone(e.currentTarget.value) ? "" : "98XXXXXXXX")}
        />
        <Field label={t.email} name="email" type="email" required autoComplete="email" hint={t.emailHint} />
        <Password t={t} isNew />
      </AuthForm>
    </>
  );
}
