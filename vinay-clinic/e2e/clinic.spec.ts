import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { problems, mailLink, totp } from "./helpers";

test.describe.configure({ mode: "serial" });

const EMAIL = "sita@example.com",
  PASSWORD = "a long quiet river";
let patientSide: BrowserContext,
  doctorSide: BrowserContext,
  patient: Page,
  doctor: Page,
  secret = "";

test.beforeAll(async ({ browser }) => {
  [patientSide, doctorSide] = await Promise.all([
    browser.newContext({ viewport: { width: 390, height: 844 } }),
    browser.newContext({ viewport: { width: 1440, height: 900 } }),
  ]);
  [patient, doctor] = await Promise.all([patientSide.newPage(), doctorSide.newPage()]);
});
test.afterAll(async () => {
  await patientSide.storageState({ path: "test-results/patient.json" });
  await doctorSide.storageState({ path: "test-results/doctor.json" });
});

test("a patient registers, confirms email and signs in by phone", async () => {
  await patient.goto("/register");
  await patient.getByLabel("Full name").fill("Sita Sharma");
  await patient.getByLabel("Phone number").fill("9812345678");
  await patient.getByLabel("Email").fill(EMAIL);
  await patient.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await patient.getByRole("button", { name: "Create an account" }).click();
  await expect(patient.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await patient.goto(await mailLink(EMAIL, "Confirm"));
  await expect(patient).toHaveURL(/welcome/);
  await expect(patient.getByLabel("Phone")).toHaveValue(/9812345678/);
  await patient.getByLabel("I agree").check();
  await patient.getByRole("button", { name: "Continue" }).click();
  await expect(patient.getByRole("heading", { name: /Sita/ })).toBeVisible();
  await patientSide.clearCookies();
  await patient.goto("/patient/records");
  await expect(patient).toHaveURL(/login\?next=/);
  await patient.getByLabel("Phone or email").fill("981-2345678");
  await patient.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await patient.getByRole("button", { name: "Sign in" }).click();
  await expect(patient).toHaveURL(/patient\/records$/);
});

test("a patient cannot open the doctor workspace", async () => {
  await patient.goto("/doctor/patients");
  await expect(patient).toHaveURL(/\/patient$/);
});

test("the doctor must set up two-step sign-in", async () => {
  await doctor.goto("/login?as=doctor");
  const signIn = async () => {
    await doctor.getByLabel("Phone or email").fill("doctor@example.com");
    await doctor.getByLabel("Password", { exact: true }).fill("doctor-pass-123");
    await doctor.getByRole("button", { name: "Sign in" }).click();
  };
  await signIn();
  await expect(doctor).toHaveURL(/setup-mfa/);
  await doctor.getByLabel("Password", { exact: true }).fill("doctor-pass-123");
  await doctor.getByRole("button", { name: "Continue" }).click();
  secret = (await doctor.locator("code").textContent())!;
  await doctor.getByLabel("6-digit code").fill(totp(secret));
  await expect(doctor.getByRole("heading", { name: "Today", exact: true })).toBeVisible();
  await doctorSide.clearCookies();
  await doctor.goto("/login?as=doctor");
  await signIn();
  await expect(doctor).toHaveURL(/two-factor/);
  await doctor.goto("/doctor");
  await expect(doctor).toHaveURL(/login/);
  await doctor.goto("/two-factor");
  await doctor.getByLabel("6-digit code").fill(totp(secret));
  await expect(doctor.getByRole("heading", { name: "Today", exact: true })).toBeVisible();
});

test("a patient books, moves and cancels a visit", async () => {
  await patient.goto("/patient/book");
  await patient.locator(".day").nth(2).click();
  await patient.locator(".slot").first().click();
  await patient.getByLabel("Reason").fill("Stomach pain after meals");
  await patient.getByRole("button", { name: "Confirm booking" }).click();
  await expect(patient.getByRole("heading", { name: /booked/ })).toBeVisible();
  expect(await mailLink(EMAIL, "booked")).toContain("/patient");
  await patient.getByLabel("Allergies").fill("Penicillin");
  await patient.getByRole("button", { name: "Save" }).click();
  await expect(patient.getByText("Saved")).toBeVisible();
  await patient.getByRole("link", { name: "Change time" }).click();
  await patient.locator(".day").nth(3).click();
  await patient.locator(".slot").nth(2).click();
  await patient.getByRole("button", { name: "Move to this time" }).click();
  await expect(patient.getByRole("heading", { name: /booked/ })).toBeVisible();
  const hold = patient.getByRole("button", { name: "Press and hold to cancel" });
  await hold.click();
  await expect(patient.getByText("Booked", { exact: true })).toBeVisible();
  await hold.click({ delay: 1100 });
  await expect(patient.getByText("Cancelled", { exact: true })).toBeVisible();
});

test("queue, consultation, release and correction", async () => {
  await doctor.goto("/doctor/medicines");
  await doctor.getByRole("button", { name: "Add medicine" }).click();
  await doctor.getByLabel("Name").fill("Triphala Churna");
  await doctor.getByLabel("Dose unit").fill("g");
  await doctor.getByRole("button", { name: "Save" }).click();
  await expect(doctor.getByText("Saved")).toBeVisible();
  await doctor.goto("/doctor/patients?q=sita");
  await doctor.getByRole("link", { name: /Sita Sharma/ }).click();
  await doctor.getByRole("button", { name: "Give a token" }).click();
  await expect(doctor.getByRole("link", { name: "In today's queue" })).toBeVisible();
  await patient.goto("/patient");
  await expect(patient.getByLabel("OPD-001")).toBeVisible();
  await patient.getByRole("button", { name: "Ask to be seen sooner" }).click();
  await patient.getByLabel("What is happening?").fill("Fever and dizziness");
  await patient.getByRole("button", { name: "Send request" }).click();
  await expect(patient.getByText("The doctor is reviewing your request.")).toBeVisible();
  await doctor.goto("/doctor/queue");
  await doctor.getByRole("button", { name: "Move ahead" }).click();
  await expect(doctor.getByText("Priority", { exact: true })).toBeVisible();
  await doctor.getByRole("button", { name: "Call next" }).click();
  await expect(doctor.getByRole("button", { name: "Start consultation" })).toBeVisible();
  const board = await doctorSide.newPage();
  await board.goto("/waiting-room");
  await expect(board.getByLabel("OPD-001")).toBeVisible();
  await expect(board.getByText("Sita")).toHaveCount(0);
  await board.close();
  await doctor.getByRole("button", { name: "Start consultation" }).click();
  await expect(doctor).toHaveURL(/consultations/);
  await doctor.getByLabel("Chief complaint").fill("Slow digestion");
  await doctor.getByLabel("Only you can read these").fill("SECRET NOTE");
  await doctor.getByRole("button", { name: "Add medicine" }).click();
  await doctor.getByLabel("Medicine 1", { exact: true }).fill("Triphala Churna");
  await doctor.getByRole("button", { name: "Finalize" }).click();
  await expect(doctor.getByText(/Triphala Churna needs a dose/)).toBeVisible();
  await doctor.getByLabel("Dose", { exact: true }).fill("5");
  await doctor.getByText("Night", { exact: true }).click();
  await doctor.getByLabel("Days", { exact: true }).fill("14");
  await doctor.getByLabel("Assessment, in simple words").fill("Weak digestion");
  await expect(doctor.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await doctor.getByRole("button", { name: "Finalize" }).click();
  await expect(doctor.getByText("The patient cannot see this yet")).toBeVisible();
  await patient.goto("/patient/records");
  await expect(patient.getByText("No records yet")).toBeVisible();
  await doctor.getByRole("button", { name: "Share with patient" }).click();
  await expect(doctor.getByText("The patient can read version 1")).toBeVisible();
  await patient.goto("/patient/records");
  await patient.getByRole("link", { name: /Weak digestion/ }).click();
  await expect(patient).toHaveURL(/records\/.+/);
  await expect(patient.getByText("Triphala Churna").filter({ visible: true })).toBeVisible();
  expect(await patient.content()).not.toContain("SECRET NOTE");
  await patient.goto("/patient/medicine");
  await patient.getByLabel("Taken", { exact: true }).check();
  await patient.reload();
  await expect(patient.getByLabel("Taken", { exact: true })).toBeChecked();
  await doctor.getByRole("button", { name: "Correct this record" }).click();
  await doctor.getByLabel("Reason").fill("Wrong number of days");
  await doctor.getByRole("button", { name: "Open for editing" }).click();
  await expect(doctor.getByText("Correcting version 1")).toBeVisible();
  await doctor.getByLabel("Days", { exact: true }).fill("21");
  await expect(doctor.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await doctor.getByRole("button", { name: "Finalize" }).click();
  await doctor.getByRole("button", { name: "Share with patient" }).click();
  await expect(doctor.getByText("The patient can read version 2")).toBeVisible();
});

test("pharmacy gives medicine and billing takes payment", async () => {
  await doctor.goto("/doctor/pharmacy");
  await doctor.getByRole("button", { name: "Receive stock" }).click();
  await doctor.getByLabel("Batch number").fill("TC-01");
  await doctor.getByLabel("Quantity", { exact: true }).fill("50");
  await doctor.getByLabel("Expires on").fill("2030-01-01");
  await doctor.getByLabel("Sale price each (NPR)").fill("12.50");
  await doctor.getByRole("button", { name: "Add stock" }).click();
  await expect(doctor.getByText("Batch TC-01, expires")).toBeVisible();
  await doctor.goto("/doctor/pharmacy");
  await doctor.getByRole("button", { name: "Give medicine" }).click();
  await doctor.getByLabel("Quantity", { exact: true }).fill("10");
  await doctor.getByRole("button", { name: "Give and create bill" }).click();
  await expect(doctor).toHaveURL(/billing/);
  await doctor.getByRole("button", { name: "Issue bill" }).click();
  await doctor.getByRole("button", { name: "Take payment" }).click();
  await expect(doctor.getByLabel("Amount (NPR)")).toHaveValue("125");
  await doctor.getByLabel("Amount (NPR)").fill("100");
  await doctor.getByRole("button", { name: "Record payment" }).click();
  await expect(doctor.getByText("Part paid")).toBeVisible();
  await patient.goto("/patient/billing");
  await expect(patient.getByText("Part paid")).toBeVisible();
});

test("messages follow the doctor's hours", async () => {
  await patient.goto("/patient/ask");
  await doctor.goto("/doctor/settings?tab=hours");
  const special = doctor.locator("section", { hasText: "Holidays and special days" });
  await special
    .getByLabel("Day", { exact: true })
    .fill(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date()));
  await special.getByLabel("For").selectOption("communication");
  await special.getByLabel("Opens").fill("00:00");
  await special.getByLabel("Closes").fill("23:59");
  await special.getByRole("button", { name: "Save day" }).click();
  await expect(special.getByText(/Messages:/)).toBeVisible();
  await patient.reload();
  await patient.getByLabel("Write a message").fill("Can I take it with milk?");
  await patient.getByRole("button", { name: "Send" }).click();
  await expect(patient.getByRole("listitem").filter({ hasText: "Can I take it with milk?" })).toBeVisible();
  await doctor.goto("/doctor/messages");
  await doctor.getByRole("link", { name: /Sita/ }).click();
  await doctor.getByLabel("Write a reply").fill("Warm water is better.");
  await doctor.getByRole("button", { name: "Send" }).click();
  await expect(doctor.getByRole("listitem").filter({ hasText: "Warm water is better." })).toBeVisible();
  await patient.reload();
  await expect(patient.getByText("Warm water is better.")).toBeVisible();
});

test("published details and Nepali text reach the website", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.getByText("confirming its contact details")).toBeVisible();
  await doctor.goto("/doctor/settings");
  await doctor.getByLabel("Clinic address").fill("Test Road 1");
  await doctor.locator('[name="public_address"]').check();
  await doctor.getByRole("button", { name: "Save details" }).click();
  await expect(doctor.getByText("Saved")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Test Road 1")).toBeVisible();
  await page.goto("/");
  await page.getByRole("button", { name: "नेपाली" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ne");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("आयुर्वेदिक");
});

const PUBLIC = [
  "/",
  "/about",
  "/services",
  "/our-doctor",
  "/contact",
  "/privacy",
  "/emergency",
  "/login",
  "/register",
  "/forgot",
  "/waiting-room",
];
const PATIENT = [
  "",
  "/records",
  "/book",
  "/ask",
  "/appointments",
  "/family",
  "/notifications",
  "/billing",
  "/therapy",
  "/packages",
  "/account",
  "/medicine",
].map((p) => `/patient${p}`);
const DOCTOR = [
  "",
  "/queue",
  "/appointments?view=week",
  "/follow-ups",
  "/patients",
  "/medicines",
  "/templates",
  "/messages",
  "/notifications",
  "/billing",
  "/pharmacy",
  "/panchakarma",
  "/packages",
  "/reports",
  "/settings",
  "/settings?tab=hours",
  "/settings?tab=services",
  "/settings?tab=rules",
  "/audit",
  "/security",
].map((p) => `/doctor${p}`);

for (const width of [360, 768, 1440]) {
  test(`pages are accessible and fit at ${width}px`, async ({ page }) => {
    test.setTimeout(180_000);
    const found: string[] = [];
    for (const [target, paths] of [
      [page, PUBLIC],
      [patient, PATIENT],
      [doctor, DOCTOR],
    ] as const) {
      await target.setViewportSize({ width, height: 900 });
      for (const path of paths) found.push(...(await problems(target, path)));
    }
    expect(found).toEqual([]);
  });
}

test("pages hold up in the dark theme", async () => {
  await patientSide.addCookies([{ name: "theme", value: "dark", url: "http://localhost:3100" }]);
  const found: string[] = [];
  for (const path of ["/", ...PATIENT]) found.push(...(await problems(patient, path)));
  expect(found).toEqual([]);
});
