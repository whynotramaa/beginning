import Link from "next/link";
import { brand } from "@/lib/brand";
import { i18n } from "@/lib/i18n";
import { Mark } from "./art";

export async function Brand({ href = "/", compact }: { href?: string; compact?: boolean }) {
  const { pick } = await i18n();
  return (
    <Link href={href} className="flex min-w-0 items-center gap-3">
      <Mark /><span className={`font-head font-semibold leading-tight ${compact ? "text-label" : "max-w-54"}`}>{pick(brand.en, brand.ne)}</span>
    </Link>
  );
}
