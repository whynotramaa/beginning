import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronDown, Menu as MenuIcon, LogIn } from "runeicons-react";
import { brand } from "@/lib/brand";
import { i18n } from "@/lib/i18n";
import { session } from "@/lib/session";
import { Brand } from "@/ui/brand";
import { ButtonLink } from "@/ui/core";
import { Menu, NavLink } from "@/ui/interactive";
import { LanguageSwitch, ThemeSwitch } from "@/ui/preferences";
import { POLICIES } from "./[policy]/policies";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const [{ t, pick }, user] = await Promise.all([i18n(), session()]);
  const links = [
    ["/", t.nav.home],
    ["/about", t.nav.about],
    ["/services", t.nav.services],
    ["/our-doctor", t.nav.doctor],
    ["/contact", t.nav.contact],
  ] as const;
  const login = (
    <>
      <NavLink className="nav-item" href="/login">
        {t.nav.patientLogin}
      </NavLink>
      <Link className="nav-item" href="/login?as=doctor">
        {t.nav.doctorLogin}
      </Link>
    </>
  );
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="btn absolute -top-20 left-4 z-50 focus:top-4" data-variant="primary">
        {t.nav.skip}
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <div className="mr-auto">
            <Brand />
          </div>
          <nav className="hidden items-center xl:flex" aria-label={t.nav.menu}>
            {links.map(([href, label]) => (
              <NavLink key={href} href={href} exact={href === "/"} className="nav-item">
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            <LanguageSwitch />
            <ThemeSwitch />
          </div>
          {user ? (
            <ButtonLink href="/go" className="max-md:hidden">
              {t.nav.account}
            </ButtonLink>
          ) : (
            <Menu
              className="max-md:hidden"
              label={
                <span className="btn" data-variant="soft">
                  <LogIn size={16} />
                  {t.nav.login}
                  <ChevronDown size={14} />
                </span>
              }
            >
              {login}
            </Menu>
          )}
          <ButtonLink href="/patient/book" variant="primary" className="max-sm:hidden">
            {t.nav.book}
          </ButtonLink>
          <Menu
            className="xl:hidden"
            label={
              <span className="btn bleed-end" data-variant="ghost" data-icon role="button" aria-label={t.nav.menu}>
                <MenuIcon size={20} />
              </span>
            }
          >
            <div className="grid w-64 gap-1">
              {links.map(([href, label]) => (
                <NavLink key={href} href={href} exact={href === "/"} className="nav-item">
                  {label}
                </NavLink>
              ))}
              <div className="grid gap-1 border-t border-line pt-1 md:hidden">
                {user ? (
                  <Link className="nav-item" href="/go">
                    {t.nav.account}
                  </Link>
                ) : (
                  login
                )}
              </div>
              <ButtonLink href="/patient/book" variant="primary" className="sm:hidden">
                {t.nav.book}
              </ButtonLink>
              <div className="flex items-center justify-between border-t border-line p-2 md:hidden">
                <LanguageSwitch />
                <ThemeSwitch />
              </div>
            </div>
          </Menu>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {children}
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[1fr_auto_auto] sm:gap-16 sm:px-6">
          <div className="grid max-w-sm content-start gap-3">
            <p className="text-heading font-medium">{pick(brand.en, brand.ne)}</p>
            <p className="text-label text-ink2">{t.common.emergency}</p>
          </div>
          <nav className="grid content-start gap-2" aria-label={t.footer.clinic}>
            <p className="text-label text-ink3">{t.footer.clinic}</p>
            {links.slice(1).map(([href, label]) => (
              <Link key={href} href={href} className="hover:underline">
                {label}
              </Link>
            ))}
          </nav>
          <nav className="grid content-start gap-2" aria-label={t.footer.legal}>
            <p className="text-label text-ink3">{t.footer.legal}</p>
            {POLICIES.map((p) => (
              <Link key={p} href={`/${p}`} className="hover:underline">
                {t.footer[p]}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
