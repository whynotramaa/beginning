import { MailCheck } from "runeicons-react";
import type { AuthText } from "./auth-form";

export const Sent = ({ t }: { t: AuthText }) => (
  <div className="rise grid justify-items-start gap-4" role="status">
    <span className="pulse grid size-16 place-items-center rounded-full bg-accent text-on-accent">
      <MailCheck size={28} />
    </span>
    <h1 className="text-title">{t.sentTitle}</h1>
    <p className="text-heading text-ink2">{t.sent}</p>
  </div>
);
