// Accounts on the server: the database, sign-in (Better Auth) and each person's saved progress.
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { emailOTP } from "better-auth/plugins/email-otp";
import { Kysely, sql, type Dialect } from "kysely";
import { EMPTY_DATA, cleanData, mergeData, settle, type SyncData } from "../sync/merge.ts";
import type { AccountsConfig } from "./config.ts";
import { sendCode } from "./email.ts";

const DAY = 86_400; // seconds
const CODE_MINUTES = 10;

interface Tables {
  user_data: { user_id: string; data: unknown; updated_at: Date };
}

function authOptions(config: AccountsConfig, db: Kysely<Tables>, send: typeof sendCode) {
  return {
    database: { db, type: "postgres" },
    secret: config.secret,
    baseURL: config.appUrl,
    logger: { level: "error" },
    telemetry: { enabled: false },
    session: { expiresIn: 90 * DAY, updateAge: DAY }, // stay signed in while you keep using the app
    rateLimit: { enabled: true, storage: "database" }, // sending or trying codes: 3 per minute per address
    plugins: [
      emailOTP({
        expiresIn: CODE_MINUTES * 60,
        allowedAttempts: 3,
        storeOTP: "hashed", // someone who reads the database still cannot sign in
        async sendVerificationOTP({ email, otp, type }) {
          if (type === "sign-in") await send(config, email, otp);
        },
      }),
    ],
  } satisfies BetterAuthOptions;
}

export type Accounts = Awaited<ReturnType<typeof createAccounts>>;

export async function createAccounts(config: AccountsConfig, dialect: Dialect, send: typeof sendCode = sendCode) {
  const db = new Kysely<Tables>({ dialect });
  const options = authOptions(config, db, send);
  const auth = betterAuth(options);

  // Creates the tables that are missing. Safe to run again.
  async function setup(): Promise<void> {
    const { runMigrations } = await getMigrations(options);
    await runMigrations();
    await sql`create table if not exists user_data (
      user_id text primary key references "user"(id) on delete cascade,
      data jsonb not null,
      updated_at timestamptz not null default now()
    )`.execute(db);
  }

  // Merges a device's copy into the account's copy and returns the result. The row is locked while we
  // work, so two phones saving at the same moment cannot lose each other's workouts.
  async function sync(userId: string, incoming: SyncData): Promise<SyncData> {
    return db.transaction().execute(async (tx) => {
      await sql`insert into user_data (user_id, data) values (${userId}, ${JSON.stringify(EMPTY_DATA)}::jsonb)
        on conflict (user_id) do nothing`.execute(tx);
      const row = await tx
        .selectFrom("user_data").select("data").where("user_id", "=", userId).forUpdate().executeTakeFirstOrThrow();
      const now = Date.now();
      const merged = settle(mergeData(cleanData(row.data, now) ?? EMPTY_DATA, incoming), now);
      await sql`update user_data set data = ${JSON.stringify(merged)}::jsonb, updated_at = now()
        where user_id = ${userId}`.execute(tx);
      return merged;
    });
  }

  return { auth, setup, sync, close: () => db.destroy() };
}
