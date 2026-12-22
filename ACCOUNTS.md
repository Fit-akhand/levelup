# Accounts: sign-in and backup

Optional accounts for adults, so people keep their progress when they change phones. **Off by default.**

## Try it on this computer

```
npm run dev:accounts
```

Open `/account`, enter any email, and read the 6-digit code in the terminal. No sign-ups needed: the test
database lives in `.data/` (delete that folder to start again).

## How it works

| Part | File |
|---|---|
| Rules for combining two copies | `src/lib/sync/merge.ts` |
| What changed when, and whose data it is | `src/lib/sync/meta.ts` |
| Signing in, automatic saving (browser) | `src/lib/sync/account.ts` |
| Database and sign-in (server, Better Auth) | `src/lib/server/accounts.ts` |
| Server addresses | `src/app/api/auth/`, `src/app/api/sync/` |

The device is always the main copy, so the app never waits for the internet. Two seconds after a change it
sends its copy to `/api/sync`. The server combines it with the account's copy and returns the result.

- Workouts, XP and weights from both copies are kept. For the plan and swaps, the newest change wins.
- Resetting a plan or clearing history is remembered, so old data cannot come back.
- The first time a device meets an account, the account's plan wins and the device's workouts are added.
- After signing out, progress stays on the device. A different account can never absorb it.
- Under-18s: no account, no invitation, and the server refuses their data.

## Security

Codes are stored hashed, work once, last 10 minutes and die after 3 wrong tries. Three requests a minute per
internet address. The session cookie cannot be read by scripts. Only three sign-in addresses are open.

## Still to do before going live

- [ ] Phone apps (accounts are off in them): sign-in with a token instead of a cookie
- [ ] Download my data, delete my account (both stores require deletion)
- [ ] Privacy policy and consent, checked by a lawyer; update texts that say everything stays on the device
- [ ] Limits for real traffic: many phones in India share one internet address, so 3 per minute per address is
      too strict. Also limit codes per email, and set the host's real-address header
- [ ] Test against the real hosted Postgres, then set every variable in `.env.example` and run `npm run db:setup`
