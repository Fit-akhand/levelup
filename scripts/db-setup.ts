// Creates or updates the accounts tables in the database from .env.local. Safe to run again.
// Run: npm run db:setup
import { createAccounts } from "../src/lib/server/accounts.ts";
import { accountsConfig } from "../src/lib/server/config.ts";
import { openDatabase } from "../src/lib/server/instance.ts";

const config = accountsConfig();
if (!config) throw new Error("Accounts are off or a setting is missing. See .env.example");
const accounts = await createAccounts(config, await openDatabase(config));
await accounts.setup();
await accounts.close();
console.log("Accounts tables are ready.");
