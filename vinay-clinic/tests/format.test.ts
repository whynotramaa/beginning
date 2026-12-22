import { describe, expect, it } from "vitest";
import { csvCell } from "@/lib/clinic/reports";
import { addDays, at, normalizePhone, npr, toPaisa, today, weekday } from "@/lib/format";
import { render } from "@/lib/email";

describe("format", () => {
  it("normalizes Nepal phone numbers", () => {
    for (const s of ["9841234567", "+977 984-1234567", "00977 9841234567", "९८४१२३४५६७"])
      expect(normalizePhone(s)).toBe("+9779841234567");
    for (const s of ["", "12345", "someone@example.com", "+91 9841234567"]) expect(normalizePhone(s)).toBeNull();
  });
  it("keeps money exact", () => {
    expect(toPaisa("1234.5")).toBe(123_450);
    expect(toPaisa("0.29")).toBe(29);
    for (const s of ["-5", "1.234", "abc", ""]) expect(toPaisa(s)).toBeNaN();
    expect(npr(100_000)).toBe("NPR 1,000");
  });
  it("uses clinic time", () => {
    expect(today(new Date("2026-01-01T18:20:00Z"))).toBe("2026-01-02");
    expect(at("2026-01-02", "09:00").toISOString()).toBe("2026-01-02T03:15:00.000Z");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(weekday("2026-12-22")).toBe(2);
  });
  it("neutralizes spreadsheet formulas and HTML", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(render({ subject: "<b>", body: "<script>" }).html).not.toMatch(/<script>|<b>/);
  });
});
