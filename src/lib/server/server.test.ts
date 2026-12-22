// The real sign-in and backup routes, on a real (in-memory) Postgres.
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { PGliteDialect } from "kysely";
import { createAccounts, type Accounts } from "./accounts.ts";
import { accountsConfig } from "./config.ts";
import { POST as authRoute } from "../../app/api/auth/[...all]/route.web.ts";
import { POST as syncRoute } from "../../app/api/sync/route.web.ts";
import { EMPTY_DATA } from "../sync/merge.ts";

const SITE = "http://localhost:3000";
const codes = new Map<string, string>();
const pglite = new PGlite();
let accounts: Accounts;

before(async () => {
  const config = accountsConfig({ NEXT_PUBLIC_ACCOUNTS_ENABLED: "true", APP_URL: SITE });
  assert.ok(config);
  accounts = await createAccounts(config, new PGliteDialect({ pglite }), async (_c, to, code) => void codes.set(to, code));
  await accounts.setup();
  await accounts.setup(); // running it twice is fine
  (globalThis as { __levelupAccounts?: Promise<Accounts> }).__levelupAccounts = Promise.resolve(accounts);
});
beforeEach(() => pglite.exec('delete from "rateLimit"'));
after(() => accounts.close());

function call(route: (r: Request) => Promise<Response>, path: string, body: unknown, cookie = "", headers = {}) {
  return route(new Request(SITE + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: SITE, cookie, "x-forwarded-for": "10.0.0.1", ...headers },
    body: JSON.stringify(body),
  }));
}
const askCode = (email: string) => call(authRoute, "/api/auth/email-otp/send-verification-otp", { email, type: "sign-in" });
const tryCode = (email: string, otp: string) => call(authRoute, "/api/auth/sign-in/email-otp", { email, otp });
async function signIn(email: string) {
  assert.equal((await askCode(email)).status, 200);
  const res = await tryCode(email, codes.get(email)!);
  assert.equal(res.status, 200);
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  assert.match(res.headers.getSetCookie().join(), /HttpOnly/i);
  return { cookie, id: ((await res.json()) as { user: { id: string } }).user.id };
}
const session = (id: string) => ({ id, at: "2026-12-01T10:00:00Z", week: 1, day: 1, title: "A", exercises: [] });
const save = (who: { cookie: string; id: string }, data: object, userId = who.id) =>
  call(syncRoute, "/api/sync", { userId, data: { ...EMPTY_DATA, ...data } }, who.cookie);
const ids = async (r: Response) => ((await r.json()) as { data: { sessions: { id: string }[] } }).data.sessions.map((s) => s.id);

test("sign in with a code, back up, and get everything on a second device", async () => {
  const phone = await signIn("one@example.com");
  assert.deepEqual(await ids(await save(phone, { sessions: [session("a")] })), ["a"]);
  const second = await signIn("one@example.com");
  assert.equal(second.id, phone.id);
  assert.deepEqual(await ids(await save(second, {})), ["a"]);
});

test("a new phone never replaces the account's plan, even one made before accounts existed", async () => {
  const p = await signIn("p@example.com");
  const plan = (kg: number, place: string) => ({
    age: 25, sex: "other", heightCm: 170, weightKg: kg, goal: "stay_fit", level: "beginner", place, daysPerWeek: 3,
    startedAt: "2026-12-01T10:00:00Z",
  });
  const kg = async (r: Response) => ((await r.json()) as { data: { profile: { weightKg: number } } }).data.profile.weightKg;
  assert.equal(await kg(await save(p, { profile: plan(70, "home"), swaps: { a: "b" } })), 70); // no "last changed" time
  assert.equal(await kg(await save(p, { profile: plan(99, "yoga") })), 70);
  assert.equal(await kg(await save(p, { profile: plan(10, "gym") })), 70);
  assert.equal(await kg(await save(p, { profile: plan(71, "home"), profileAt: Date.now() + 5 })), 71); // a real edit wins
});

test("one person never sees or changes another's data", async () => {
  const a = await signIn("a@example.com");
  const b = await signIn("b@example.com");
  await save(a, { sessions: [session("secret")] });
  assert.deepEqual(await ids(await save(b, {})), []);
  assert.equal((await save(b, {}, a.id)).status, 409); // naming someone else's account
  assert.equal((await save({ cookie: "", id: a.id }, {})).status, 401);
  assert.equal((await save({ cookie: a.cookie.replace(/.{12}$/, "AAAAAAAAAAA="), id: a.id }, {})).status, 401); // forged
});

test("two devices saving at the same moment both keep their workouts", async () => {
  const w = await signIn("w@example.com");
  await Promise.all(["1", "2", "3", "4", "5"].map((id) => save(w, { sessions: [session(id)] })));
  assert.deepEqual(await ids(await save(w, {})), ["1", "2", "3", "4", "5"]);
});

test("a code works once, dies after 3 wrong tries, and is not stored in readable form", async () => {
  await askCode("c@example.com");
  const code = codes.get("c@example.com")!;
  assert.match(code, /^\d{6}$/);
  const stored = JSON.stringify((await pglite.query("select * from verification")).rows);
  assert.ok(!stored.includes(code));
  const wrong = code === "000000" ? "111111" : "000000";
  for (let i = 0; i < 3; i++) {
    await pglite.exec('delete from "rateLimit"');
    assert.notEqual((await tryCode("c@example.com", wrong)).status, 200);
  }
  await pglite.exec('delete from "rateLimit"');
  assert.notEqual((await tryCode("c@example.com", code)).status, 200);

  await signIn("d@example.com");
  assert.notEqual((await tryCode("d@example.com", codes.get("d@example.com")!)).status, 200);
});

test("asking for many codes is slowed down", async () => {
  const statuses = [];
  for (let i = 0; i < 5; i++) statuses.push((await askCode(`r${i}@example.com`)).status);
  assert.deepEqual(statuses, [200, 200, 200, 429, 429]);
});

test("signing out ends the session on the server", async () => {
  const s = await signIn("s@example.com");
  assert.equal((await call(authRoute, "/api/auth/sign-out", {}, s.cookie)).status, 200);
  assert.equal((await save(s, {})).status, 401);
});

test("under-18 data is refused, and so are other sites, bad bodies and unused addresses", async () => {
  const t = await signIn("t@example.com");
  const teen = {
    age: 16, sex: "other", heightCm: 170, weightKg: 60, goal: "stay_fit", level: "beginner", place: "home",
    daysPerWeek: 3, startedAt: "2026-12-01T10:00:00Z",
  };
  assert.equal((await save(t, { profile: teen })).status, 403);
  assert.equal((await call(syncRoute, "/api/sync", null, t.cookie)).status, 409);
  assert.equal((await call(syncRoute, "/api/sync", { userId: t.id, data: 5 }, t.cookie)).status, 400);
  assert.equal((await call(syncRoute, "/api/sync", {}, t.cookie, { "Content-Type": "text/plain" })).status, 415);
  assert.equal((await call(authRoute, "/api/auth/sign-up/email", {})).status, 404);
  assert.equal((await call(authRoute, "/api/auth/update-user", {}, t.cookie)).status, 404);
  const evil = await call(authRoute, "/api/auth/sign-out", {}, t.cookie, { Origin: "https://evil.example" });
  assert.equal(evil.status, 403);
});

test("production refuses to start accounts with a missing or weak setting", () => {
  const ok = {
    NEXT_PUBLIC_ACCOUNTS_ENABLED: "true", NODE_ENV: "production", DATABASE_URL: "postgres://x", APP_URL: "https://x.example",
    AUTH_SECRET: "x".repeat(32), RESEND_API_KEY: "k", EMAIL_FROM: "a@x.example",
  };
  assert.ok(accountsConfig(ok));
  for (const key of Object.keys(ok).filter((k) => k !== "NODE_ENV")) assert.equal(accountsConfig({ ...ok, [key]: "" }), null, key);
  assert.equal(accountsConfig({ ...ok, AUTH_SECRET: "short" }), null);
  assert.equal(accountsConfig({ ...ok, APP_URL: "http://x.example" }), null);
});
