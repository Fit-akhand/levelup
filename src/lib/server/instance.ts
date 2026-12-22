// The one shared set of accounts tools for this server, created on first use.
import type { Dialect } from "kysely";
import { createAccounts, type Accounts } from "./accounts.ts";
import { accountsConfig, type AccountsConfig } from "./config.ts";

export async function openDatabase(config: AccountsConfig): Promise<Dialect> {
  if (config.databaseUrl) {
    const [{ PostgresDialect }, { Pool }] = await Promise.all([import("kysely"), import("pg")]);
    return new PostgresDialect({ pool: new Pool({ connectionString: config.databaseUrl, max: 5 }) });
  }
  // Development: a real Postgres inside Node, saved in .data/. Nothing to install or sign up for.
  const [{ PGliteDialect }, { PGlite }, { mkdir }] = await Promise.all([
    import("kysely"), import("@electric-sql/pglite"), import("node:fs/promises"),
  ]);
  await mkdir(".data", { recursive: true });
  return new PGliteDialect({ pglite: new PGlite(".data/accounts") });
}

async function open(): Promise<Accounts | null> {
  const config = accountsConfig();
  if (!config) return null;
  const accounts = await createAccounts(config, await openDatabase(config));
  if (!config.production) await accounts.setup(); // live: npm run db:setup, once per release
  return accounts;
}

// Kept on globalThis, because Next.js reloads this file on every edit and the test database opens only once.
const shared = globalThis as { __levelupAccounts?: Promise<Accounts | null> };

export function getAccounts(): Promise<Accounts | null> {
  shared.__levelupAccounts ??= open().catch((error: unknown) => {
    shared.__levelupAccounts = undefined; // try again on the next request
    throw error;
  });
  return shared.__levelupAccounts;
}
