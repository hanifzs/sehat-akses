import { config } from "dotenv";
import { hash } from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { postgresConnection } from "../src/server/environment";
import { identity, password } from "../src/domain/validation";
import { audit, transaction } from "../src/services/shared";

async function main() {
  config({ path: ".env.local", quiet: true }); config({ path: ".env", quiet: true });
  if (!process.argv.includes("--create-first-admin")) throw new Error("Explicit provisioning flag required.");
  const input = { name: process.env.ADMIN_NAME ?? "", email: process.env.ADMIN_EMAIL ?? "", password: process.env.ADMIN_PASSWORD ?? "", password_confirmation: process.env.ADMIN_PASSWORD ?? "" };
  const profile = identity(input), secret = await hash(password(input), 12);
  const db = new PrismaClient({ adapter: new PrismaPg(postgresConnection(process.env.DIRECT_URL, process.env.VERCEL === "1" || process.env.APP_ENV !== "local")), log: [] });
  try {
    await transaction(db, async tx => {
      if (await tx.user.count({ where: { role: "admin" } })) throw new Error("Admin already exists. Use authenticated account management.");
      const admin = await tx.user.create({ data: { ...profile, password: secret, role: "admin" } });
      await audit(tx, admin.id, "account.provision");
    });
    console.log("First admin created privately. No default password or HTTP setup endpoint.");
  } finally { await db.$disconnect(); }
}
main().catch(() => { console.error("Provisioning ditolak/gagal. Periksa private ADMIN_NAME/EMAIL/PASSWORD, DIRECT_URL, dan pastikan belum ada admin. Tidak ada credential ditampilkan."); process.exitCode = 1; });
