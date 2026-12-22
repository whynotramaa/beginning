import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import setup from "../tests/setup";

rmSync(".next", { recursive: true, force: true });
await setup();
execFileSync("tsx", ["scripts/seed.ts"], { stdio: "inherit" });
execFileSync("tsx", ["scripts/create-doctor.ts", "doctor@example.com", "Dr. Test Doctor"], { stdio: "inherit" });
