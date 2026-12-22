import { publicBoard } from "@/lib/clinic/queue";
import { i18n } from "@/lib/i18n";
import { Brand } from "@/ui/brand";
import { LanguageSwitch } from "@/ui/preferences";
import { Board } from "./board";

export const metadata = { title: "Waiting room", robots: { index: false } };

export default async function WaitingRoom() {
  const [{ t, lang }, board] = await Promise.all([i18n(), publicBoard()]);
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] gap-6 p-4 sm:p-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Brand />
        <LanguageSwitch />
      </header>
      <Board initial={board} text={t.waiting} lang={lang} />
    </div>
  );
}
