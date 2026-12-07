import { parse } from "dotenv";
import { readFile, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { postgresConnection } from "../src/server/environment";

async function main() {
  const path = process.argv[2];
  if (!path || !process.argv.includes("--disposable-empty-branch")) throw new Error("Explicit private env file and disposable branch acknowledgement required.");
  const env = parse(await readFile(path));
  const direct = new PrismaClient({ adapter: new PrismaPg(postgresConnection(env.DIRECT_URL, true)), log: [] });
  try {
    const tables = await direct.$queryRaw<{ name: string }[]>`SELECT table_name AS name FROM information_schema.tables WHERE table_schema='public'`;
    if (tables.length) throw new Error("Verification requires entirely empty branch before migration.");
  } finally { await direct.$disconnect(); }
  console.log("Verified empty disposable Neon branch via TLS/certificate verification.");
  async function run(args: string[], extra: Record<string, string> = {}) {
    const child = spawn(process.execPath, args, { env: { ...process.env, ...env, ...extra }, stdio: ["ignore", "pipe", "pipe"] });
    let text = ""; child.stdout.on("data", bytes => { text += String(bytes); }); child.stderr.on("data", bytes => { text += String(bytes); });
    const [code] = await once(child, "exit");
    await writeFile(path + (args.includes("deploy") ? ".migration.log" : ".integration.log"), text, { mode: 0o600 });
    if (code !== 0) throw new Error("Remote verification failed; inspect private log locally, not in chat.");
    const totals = text.match(/(?:ℹ|#) (?:tests|pass|fail) \d+/g);
    console.log(totals?.join(", ") ?? "Controlled migrations applied successfully.");
  }
  await run(["node_modules/prisma/build/index.js", "migrate", "deploy"]);
  await run(["node_modules/tsx/dist/cli.mjs", "--test", "--test-concurrency=1", "tests/integration.test.ts"], {
    PRISMA_TEST_DATABASE_URL: env.DATABASE_URL, PRISMA_TEST_EMPTY_BRANCH: "sehat-akses-verification-20261204",
  });
  console.log("Remote Prisma/Neon pooled integration complete, disposable fixtures retained until branch expiry. Staging application catalog untouched.");
}
main().catch(() => { console.error("Neon verification failed safely. No credential printed; inspect private logs/configuration."); process.exitCode = 1; });
