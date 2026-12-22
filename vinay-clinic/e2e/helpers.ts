import { createHmac } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function totp(secret: string, now = Date.now()) {
  const bits = [...secret.replace(/=+$/, "")].map((c) => BASE32.indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));
  const mac = createHmac("sha1", key).update(counter).digest();
  return String((mac.readUInt32BE(mac.at(-1)! & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

export async function mailLink(to: string, subject: string) {
  let link: string | undefined;
  await expect
    .poll(async () => {
      const mails: { to: string | string[]; subject: string; text: string }[] = await (
        await fetch("http://localhost:3199/mails")
      ).json();
      link = mails.findLast((m) => m.to.includes(to) && m.subject.includes(subject))?.text.match(/https?:\/\/\S+/)?.[0];
      return link;
    })
    .toBeTruthy();
  return link!;
}

export async function problems(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator("h1").first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  return [
    ...(overflow > 0 ? [`${path}: scrolls sideways by ${overflow}px`] : []),
    ...violations.map((v) => `${path}: ${v.id} ${v.nodes.map((n) => n.target).join(" | ")}`),
  ];
}
