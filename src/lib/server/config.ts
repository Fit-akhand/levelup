// Server settings for accounts, read from environment variables (never from the browser).
//   DATABASE_URL    Postgres address. Empty while developing = a small test database in .data/
//   AUTH_SECRET     long random text that protects sign-ins (npm run keys)
//   APP_URL         the website's own address, for example https://levelup.example
//   RESEND_API_KEY  sends the code emails. Empty while developing = the code is printed in the terminal
//   EMAIL_FROM      for example  Level Up <hello@levelup.example>

type Env = Record<string, string | undefined>;

export interface AccountsConfig {
  production: boolean;
  databaseUrl?: string;
  secret: string;
  appUrl?: string;
  email?: { apiKey: string; from: string };
}

// null = accounts are switched off, or something is missing. In production every setting is required:
// better no accounts than accounts with a known secret or codes in a log file.
export function accountsConfig(env: Env = process.env): AccountsConfig | null {
  if (env.NEXT_PUBLIC_ACCOUNTS_ENABLED !== "true") return null;
  const production = env.NODE_ENV === "production";
  const email = env.RESEND_API_KEY && env.EMAIL_FROM ? { apiKey: env.RESEND_API_KEY, from: env.EMAIL_FROM } : undefined;
  const secret = env.AUTH_SECRET || (production ? "" : "development-only-secret-never-used-in-production");
  if (secret.length < 32) return null;
  if (production && (!env.DATABASE_URL || !env.APP_URL?.startsWith("https://") || !email)) return null;
  return { production, databaseUrl: env.DATABASE_URL || undefined, secret, appUrl: env.APP_URL || undefined, email };
}
