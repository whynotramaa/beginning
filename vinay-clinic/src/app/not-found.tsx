import { i18n } from "@/lib/i18n";
import { ScrollArt } from "@/ui/art";
import { ButtonLink, Empty } from "@/ui/core";

export default async function NotFound() {
  const { t } = await i18n();
  return <main className="grid min-h-dvh place-items-center"><Empty art={<ScrollArt />} title={t.common.notFound} action={<ButtonLink href="/" variant="primary">{t.common.goHome}</ButtonLink>}>{t.common.notFoundLead}</Empty></main>;
}
