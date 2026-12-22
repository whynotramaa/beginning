import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { brand } from "@/lib/brand";
import { i18n } from "@/lib/i18n";
import { ServiceWorker } from "@/ui/service-worker";
import { Toaster } from "@/ui/toast";
import "./globals.css";

const open = localFont({
  src: "../../node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2",
  variable: "--font-open",
  weight: "400 700",
});
const nepali = localFont({
  src: "../../node_modules/@fontsource-variable/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-wght-normal.woff2",
  variable: "--font-ne",
  weight: "100 900",
  preload: false,
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000"),
  title: { default: brand.en, template: `%s | ${brand.en}` },
  description: "Book Ayurvedic consultations, follow your token and keep your prescriptions in one place.",
  appleWebApp: { capable: true, title: "Vinay Ayurved", statusBarStyle: "default" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { lang } = await i18n();
  const theme = (await cookies()).get("theme")?.value === "dark" ? "dark" : "light";
  return (
    <html lang={lang} data-theme={theme} data-face={process.env.FACE} className={`${open.variable} ${nepali.variable}`}>
      <body>
        {process.env.FACE &&
          [400, 500].map((w) => (
            <link
              key={w}
              rel="preload"
              as="font"
              type="font/woff2"
              href={`/fonts/haffer-${w}.woff2`}
              crossOrigin="anonymous"
            />
          ))}
        {children}
        <Toaster />
        <ServiceWorker />
      </body>
    </html>
  );
}
