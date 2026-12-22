import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { brand } from "@/lib/brand";
import { i18n } from "@/lib/i18n";
import { ServiceWorker } from "@/ui/service-worker";
import { Toaster } from "@/ui/toast";
import "./globals.css";

const body = localFont({
  src: "../../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
  variable: "--font-body",
  weight: "100 1000",
});
const headline = localFont({
  src: "../../node_modules/@fontsource-variable/stack-sans-headline/files/stack-sans-headline-latin-wght-normal.woff2",
  variable: "--font-headline",
  weight: "200 700",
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
  themeColor: "#f2f2f3",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { lang } = await i18n();
  const theme = (await cookies()).get("theme")?.value === "lights" ? "lights" : "day";
  return (
    <html lang={lang} data-theme={theme} className={`${body.variable} ${headline.variable} ${nepali.variable}`}>
      <body>
        {children}
        <Toaster />
        <ServiceWorker />
      </body>
    </html>
  );
}
