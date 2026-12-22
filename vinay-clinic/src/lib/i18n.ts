import { cookies } from "next/headers";
import { cache } from "react";
import { en, type Messages } from "@/messages/en";
import { ne } from "@/messages/ne";

export type Lang = "en" | "ne";
export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ""));

export const i18n = cache(async (): Promise<{ t: Messages; lang: Lang; pick: (en: string, ne: string) => string }> => {
  const lang: Lang = (await cookies()).get("lang")?.value === "ne" ? "ne" : "en";
  return { t: lang === "ne" ? ne : en, lang, pick: (e, n) => (lang === "ne" && n) || e };
});
