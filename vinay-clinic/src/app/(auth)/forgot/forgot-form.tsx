"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Field } from "@/ui/form";
import { AuthForm, authError, text, type AuthText } from "../auth-form";
import { Sent } from "../sent";

export function ForgotForm({ t }: { t: AuthText }) {
  const [sent, setSent] = useState(false);
  if (sent) return <Sent t={t} />;
  return (
    <>
      <div>
        <h1 className="text-title">{t.resetTitle}</h1>
        <p className="mt-1 text-ink2">{t.resetLead}</p>
      </div>
      <AuthForm
        label={t.sendLink}
        submit={async (data) => {
          const { error } = await authClient.requestPasswordReset({ email: text(data, "email"), redirectTo: "/reset" });
          if (error) return authError(error, t);
          setSent(true);
        }}
      >
        <Field label={t.email} name="email" type="email" required autoComplete="email" />
      </AuthForm>
    </>
  );
}
