"use client";

import { authClient } from "@/lib/auth-client";
import { AuthForm, Password, authError, type AuthText } from "../auth-form";

export const ResetForm = ({ t, token }: { t: AuthText; token: string }) => (
  <AuthForm
    label={t.save}
    submit={async (data) => {
      const { error } = await authClient.resetPassword({ newPassword: String(data.get("password")), token });
      if (error) return error.code === "INVALID_TOKEN" ? t.badLink : authError(error, t);
      location.assign("/login");
    }}
  >
    <Password t={t} isNew />
  </AuthForm>
);
