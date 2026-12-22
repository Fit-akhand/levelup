// Sends the sign-in code. Resend is called with a plain fetch, so another email company is easy to swap in.
import type { AccountsConfig } from "./config.ts";

export async function sendCode(config: AccountsConfig, to: string, code: string): Promise<void> {
  if (!config.email) {
    // Development only: accountsConfig() refuses to run production without an email sender.
    if (!config.production) console.log(`\n[accounts] Sign-in code for ${to}: ${code}\n`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${config.email.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: config.email.from,
      to: [to],
      subject: `${code} is your Level Up code`,
      text: `Your Level Up sign-in code is ${code}\n\nIt works for 10 minutes. If you did not ask for it, ignore this email.`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Email service answered ${res.status}`); // no address or code in the logs
}
