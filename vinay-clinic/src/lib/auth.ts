import { hash, verify } from "@node-rs/argon2";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins";
import { brand } from "./brand";
import { pool } from "./db";
import { sendEmail } from "./email";
import { normalizePhone } from "./format";

const create = () =>
  betterAuth({
    appName: brand.en,
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL,
    database: pool(),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: 30 * 60,
      password: {
        hash: (password) => hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 }),
        verify: ({ hash: stored, password }) => verify(stored, password),
      },
      sendResetPassword: async ({ user, url }) =>
        sendEmail({
          to: user.email,
          subject: "Reset your password",
          body: "Someone asked to reset the password for your clinic account. The link works for 30 minutes. If this was not you, ignore this email and your password stays the same.",
          action: { label: "Choose a new password", url },
        }),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) =>
        sendEmail({
          to: user.email,
          subject: "Confirm your email address",
          body: "Confirm this address to finish creating your clinic account. The link works for one hour. If you did not sign up, ignore this email.",
          action: { label: "Confirm email", url },
        }),
    },
    user: {
      additionalFields: {
        role: { type: "string", required: true, defaultValue: "PATIENT", input: false },
        phone: { type: "string", required: false },
        language: { type: "string", required: false, defaultValue: "en" },
        emailUpdates: { type: "boolean", required: false, defaultValue: true },
      },
    },
    session: { expiresIn: 60 * 60 * 24 * 14, updateAge: 60 * 60 * 24 },
    rateLimit: {
      enabled: process.env.NODE_ENV === "production",
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 300, max: 10 },
        "/sign-up/email": { window: 3600, max: 10 },
        "/request-password-reset": { window: 3600, max: 5 },
        "/send-verification-email": { window: 3600, max: 5 },
        "/two-factor/*": { window: 300, max: 10 },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const phone = normalizePhone(String((user as { phone?: string }).phone ?? ""));
            if (!phone && (user as { role?: string }).role !== "DOCTOR,SUPER_ADMIN") {
              throw new APIError("BAD_REQUEST", { message: "Enter a valid Nepal phone number." });
            }
            return { data: { ...user, phone } };
          },
        },
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/two-factor/enable" && ctx.body?.method === "otp") throw new APIError("BAD_REQUEST");
        if (ctx.path === "/update-user" && ctx.body && "phone" in ctx.body) {
          const phone = normalizePhone(String(ctx.body.phone));
          if (!phone) throw new APIError("BAD_REQUEST", { message: "Enter a valid Nepal phone number." });
          return { context: { ...ctx, body: { ...ctx.body, phone } } };
        }
        if (ctx.path !== "/sign-in/email") return;
        const phone = normalizePhone(String(ctx.body?.email ?? ""));
        if (!phone) return;
        const { rows } = await pool().query(`select email from "user" where phone = $1 and "emailVerified" limit 2`, [
          phone,
        ]);
        const email = rows.length === 1 ? rows[0].email : "nobody@invalid.example";
        return { context: { ...ctx, body: { ...ctx.body, email } } };
      }),
    },
    plugins: [twoFactor({ issuer: brand.en }), nextCookies()],
  });

const store = globalThis as unknown as { clinicAuth?: ReturnType<typeof create> };
export const auth = () => (store.clinicAuth ??= create());
