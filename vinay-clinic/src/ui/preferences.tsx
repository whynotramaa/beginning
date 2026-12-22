import { cookies } from "next/headers";
import { Moon, Sun } from "runeicons-react";
import { setLanguage, toggleTheme } from "@/app/preferences";
import { i18n } from "@/lib/i18n";
import { Button } from "./core";

export async function LanguageSwitch() {
  const { t, lang } = await i18n();
  return (
    <form action={setLanguage} className="seg" role="group" aria-label={t.common.language}>
      <button name="lang" value="en" lang="en" aria-pressed={lang === "en"}>
        English
      </button>
      <button name="lang" value="ne" lang="ne" aria-pressed={lang === "ne"}>
        नेपाली
      </button>
    </form>
  );
}

export async function ThemeSwitch() {
  const { t } = await i18n();
  const dark = (await cookies()).get("theme")?.value === "lights";
  return (
    <form action={toggleTheme}>
      <Button type="submit" variant="ghost" icon aria-label={t.nav.theme}>
        {dark ? <Sun size={22} /> : <Moon size={22} />}
      </Button>
    </form>
  );
}
