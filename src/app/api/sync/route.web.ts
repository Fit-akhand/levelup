// POST /api/sync   body: { userId, data }   answer: { data }
// Saves this device's progress to the signed-in person's account and returns the combined result.
import { ADULT_AGE, cleanData } from "../../../lib/sync/merge.ts";
import { getAccounts } from "../../../lib/server/instance.ts";

const MAX_BYTES = 3_000_000; // many years of workouts
const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request): Promise<Response> {
  // Other websites cannot send this content type here without the browser asking us first (and we say no).
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("bad_request", 415);
  const accounts = await getAccounts();
  if (!accounts) return fail("accounts_disabled", 503);

  const session = await accounts.auth.api.getSession({ headers: request.headers });
  if (!session) return fail("signed_out", 401);

  if (Number(request.headers.get("content-length")) > MAX_BYTES) return fail("too_large", 413);
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BYTES) return fail("too_large", 413);
  let body: { userId?: unknown; data?: unknown } | null;
  try {
    body = JSON.parse(text);
  } catch {
    return fail("bad_request", 400);
  }
  // The data on the device must belong to the person who is signed in.
  if (body?.userId !== session.user.id) return fail("wrong_account", 409);
  const data = cleanData(body.data, Date.now());
  if (!data) return fail("bad_request", 400);
  // Under-18s' data stays on their device.
  if (data.profile && data.profile.age < ADULT_AGE) return fail("adults_only", 403);

  return Response.json({ data: await accounts.sync(session.user.id, data) }, { headers: { "Cache-Control": "no-store" } });
}
