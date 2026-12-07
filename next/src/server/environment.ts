export class ConfigurationError extends Error {
  constructor() { super("Konfigurasi PostgreSQL belum lengkap atau tidak aman."); }
}

export function postgresConnection(value: string | undefined, production = process.env.NODE_ENV === "production") {
  if (!value) throw new ConfigurationError();
  let url: URL;
  try { url = new URL(value); } catch { throw new ConfigurationError(); }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (!["postgresql:", "postgres:"].includes(url.protocol) || !url.username || !url.password || url.pathname.length < 2 ||
    (production && local) || (!local && !["require", "verify-full", "verify-ca"].includes(url.searchParams.get("sslmode") ?? ""))) {
    throw new ConfigurationError();
  }
  // node-postgres parses sslmode=require itself; remove URI SSL options so they
  // cannot override explicit certificate verification below. Never disable verify.
  for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert", "uselibpqcompat"]) url.searchParams.delete(key);
  return { connectionString: url.toString(), ssl: local ? false as const : { rejectUnauthorized: true as const }, max: 3,
    connectionTimeoutMillis: 10_000, idleTimeoutMillis: 10_000 };
}
