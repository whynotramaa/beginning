import { i18n } from "@/lib/i18n";
import { ForgotForm } from "./forgot-form";

export const metadata = { title: "Reset password" };

export default async function Forgot() {
  return <ForgotForm t={(await i18n()).t.auth} />;
}
