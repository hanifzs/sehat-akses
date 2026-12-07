import { parse } from "dotenv";
import { readFile, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";

async function main() {
  const [envPath, cliPath] = process.argv.slice(2);
  const linked = JSON.parse(await readFile(".vercel/project.json", "utf8"));
  if (linked.projectName !== "sehat-akses-staging") throw new Error("Only Sehat Akses staging project is permitted.");
  const env = parse(await readFile(envPath));
  // No DIRECT_URL, admin password or account-file content goes to hosting.
  for (const key of ["DATABASE_URL", "AUTH_SECRET", "APP_ENV", "APP_URL", "APP_TIMEZONE"]) {
    if (!env[key]) throw new Error("Missing private staging setting.");
    const args = [cliPath, "env", "add", key, "production", "--yes", "--scope", "cityreportproject"];
    if (["DATABASE_URL", "AUTH_SECRET"].includes(key)) args.push("--sensitive");
    const child = spawn(process.execPath, args, { stdio: ["pipe", "pipe", "pipe"] });
    child.stdin.end(env[key]); // Secret never in command/history/process arguments.
    let output = ""; child.stdout.on("data", b => { output += b; }); child.stderr.on("data", b => { output += b; });
    const [code] = await once(child, "exit");
    if (code !== 0) { await writeFile(envPath + `.vercel-${key}.log`, output, { mode: 0o600 }); throw new Error("Environment upload failed. Inspect private log locally."); }
    console.log(`Configured ${key} on dedicated staging project (value hidden).`);
  }
}
main().catch(() => { console.error("Vercel staging config failed. No credential displayed; no other project modified."); process.exitCode = 1; });
