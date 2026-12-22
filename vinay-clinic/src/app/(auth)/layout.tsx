import type { ReactNode } from "react";
import { Brand } from "@/ui/brand";
import { LanguageSwitch } from "@/ui/preferences";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] gap-8 px-4 py-3 sm:px-6">
      <header className="flex items-center justify-between gap-3">
        <Brand />
        <LanguageSwitch />
      </header>
      <main className="mx-auto grid w-full max-w-md content-center gap-6 pb-16">{children}</main>
    </div>
  );
}
