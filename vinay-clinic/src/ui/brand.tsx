import Link from "next/link";
import { brand } from "@/lib/brand";
import { i18n } from "@/lib/i18n";
import { Mark } from "./art";

export async function Brand({ href = "/" }: { href?: string }) {
  const { pick } = await i18n();
  return (
    <Link href={href} aria-label={pick(brand.en, brand.ne)} className="grid size-12 place-items-center rounded-control">
      <Mark />
    </Link>
  );
}
