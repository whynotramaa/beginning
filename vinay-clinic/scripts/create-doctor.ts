import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { auth } from "../src/lib/auth";
import { pool } from "../src/lib/db";

const [email, ...nameParts] = process.argv.slice(2);
const name = nameParts.join(" ");
if (!email || !name) throw new Error('Usage: npm run doctor:create -- doctor@example.com "Dr. Full Name"');

let password = process.env.DOCTOR_PASSWORD;
if (!password) {
  const rl = createInterface({ input: stdin, output: stdout });
  password = await rl.question("Password (at least 12 characters, visible while typing): ");
  rl.close();
}
if (password.length < 12) throw new Error("The password needs at least 12 characters");

const ctx = await auth().$context;
const user = await ctx.internalAdapter.createUser(
  {
    email: email.toLowerCase(),
    name,
    emailVerified: true,
    role: "DOCTOR,SUPER_ADMIN",
  },
  { method: "admin" },
);
await ctx.internalAdapter.linkAccount({
  userId: user.id,
  providerId: "credential",
  accountId: user.id,
  password: await ctx.password.hash(password),
});
console.log(`Created ${email}. The first sign-in asks for an authenticator app.`);
await pool().end();
