import type { ReactNode } from "react";
import { i18n } from "@/lib/i18n";
import { Brand } from "@/ui/brand";
import { Hero } from "@/ui/hero";
import { LanguageSwitch } from "@/ui/preferences";

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = await i18n();
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="grid grid-rows-[auto_1fr] gap-8 px-4 py-5 sm:px-10 sm:py-8">
        <header className="flex flex-wrap items-center justify-between gap-3"><Brand /><LanguageSwitch /></header>
        <main className="mx-auto grid w-full max-w-md content-center gap-6 pb-10">{children}</main>
      </div>
      <aside className="hidden content-center gap-6 border-l border-line p-12 lg:grid"><Hero label={t.home.grind} /><p className="text-center text-heading text-ink2">{t.auth.artLine}</p></aside>
    </div>
  );
}
