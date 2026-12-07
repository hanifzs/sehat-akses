import "server-only";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { postgresConnection } from "./environment";

const singleton = globalThis as unknown as { sehatPrisma?: PrismaClient };

/** Lazy: generate/build can run without contacting or seeding any database. */
export function database(): PrismaClient {
  if (!singleton.sehatPrisma) {
    const production = process.env.VERCEL === "1" || (process.env.NODE_ENV === "production" && process.env.APP_ENV !== "local");
    const adapter = new PrismaPg(postgresConnection(process.env.DATABASE_URL, production));
    singleton.sehatPrisma = new PrismaClient({ adapter, log: [] });
  }
  return singleton.sehatPrisma;
}
