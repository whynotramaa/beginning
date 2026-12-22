export const TZ = "Asia/Kathmandu";

export const today = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
export const at = (day: string, time: string) => new Date(`${day}T${time.slice(0, 5)}:00+05:45`);
export const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();

const loc = (lang?: string) => (lang === "ne" ? "ne-NP" : "en-GB");
export const fmtDate = (d: Date | string, lang?: string) =>
  new Intl.DateTimeFormat(loc(lang), { timeZone: TZ, day: "numeric", month: "short", year: "numeric" }).format(
    typeof d === "string" && d.length === 10 ? at(d, "12:00") : new Date(d),
  );
export const fmtTime = (d: Date | string, lang?: string) =>
  new Intl.DateTimeFormat(loc(lang), { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true }).format(
    new Date(d),
  );
export const fmtDateTime = (d: Date | string, lang?: string) => `${fmtDate(d, lang)}, ${fmtTime(d, lang)}`;

export const npr = (paisa: number) =>
  `NPR ${(paisa / 100).toLocaleString("en-IN", { minimumFractionDigits: paisa % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

export function toPaisa(input: string): number {
  const m = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(input.trim());
  if (!m) return NaN;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

export function normalizePhone(input: string): string | null {
  const digits = input
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966))
    .replace(/[\s()-]/g, "")
    .replace(/^(\+|00)/, "");
  const local = digits.startsWith("977") && digits.length > 10 ? digits.slice(3) : digits;
  if (/^9[678]\d{8}$/.test(local) || /^0?[1-8]\d{7}$/.test(local)) return `+977${local.replace(/^0/, "")}`;
  return null;
}

export const token = (n: number) => `OPD-${String(n).padStart(3, "0")}`;
export const ageFrom = (dob: string | null) => {
  if (!dob) return null;
  const [y = 0, m = 0, d = 0] = dob.split("-").map(Number);
  const [ty = 0, tm = 0, td = 0] = today().split("-").map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
};
