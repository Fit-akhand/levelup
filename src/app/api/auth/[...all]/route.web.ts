// Sign-in. Better Auth has many more addresses (passwords, profile edits...). We open only the ones we use.
import { getAccounts } from "../../../../lib/server/instance.ts";

const OPEN = new Set([
  "POST /api/auth/email-otp/send-verification-otp",
  "POST /api/auth/sign-in/email-otp",
  "POST /api/auth/sign-out",
]);

async function handle(request: Request): Promise<Response> {
  if (!OPEN.has(`${request.method} ${new URL(request.url).pathname}`)) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }
  const accounts = await getAccounts();
  if (!accounts) return Response.json({ error: "accounts_disabled" }, { status: 503 });
  return accounts.auth.handler(request);
}

export { handle as POST };
