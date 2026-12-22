import { mkdir, writeFile } from "node:fs/promises";
import { Resend } from "resend";
import { brand } from "./brand";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export type Mail = { to: string; subject: string; body: string; action?: { label: string; url: string }; key?: string };

export function render({ subject, body, action }: Omit<Mail, "to" | "key">) {
  const html = `<!doctype html><html><body style="margin:0;background:#F2F2F3;font-family:Arial,'Noto Sans Devanagari',sans-serif;color:#111111">
<div style="max-width:520px;margin:0 auto;padding:32px 20px"><p style="font-weight:bold;color:#084734">${esc(brand.en)}</p>
<div style="background:#fff;border:1px solid #E2E2E4;border-radius:24px;padding:24px"><h1 style="font-size:20px;margin:0 0 12px">${esc(subject)}</h1>
<p style="font-size:16px;line-height:1.6;margin:0 0 20px">${esc(body)}</p>${
    action
      ? `<a href="${esc(action.url)}" style="display:inline-block;background:#084734;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none">${esc(action.label)}</a>`
      : ""
  }
</div></div></body></html>`;
  return { html, text: `${body}${action ? `\n\n${action.label}: ${action.url}` : ""}\n\n${brand.en}` };
}

export async function sendEmail(mail: Mail) {
  const { html, text } = render(mail);
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY is not set");
    await mkdir(".mail", { recursive: true });
    await writeFile(`.mail/${Date.now()}-${mail.to.replace(/[^\w.@-]/g, "_")}.txt`, `${mail.subject}\n\n${text}\n`);
    return;
  }
  const from = process.env.EMAIL_FROM;
  if (!from) throw new Error("EMAIL_FROM is not set");
  const { error } = await new Resend(key).emails.send(
    { from, to: mail.to, subject: mail.subject, html, text },
    mail.key ? { idempotencyKey: mail.key } : undefined,
  );
  if (error) throw new Error(`Resend rejected the message: ${error.name}`);
}
