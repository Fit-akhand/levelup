// Signing in and out, and keeping this device and the account the same.
// The device is always the main copy: the app never waits for the internet.
import { useSyncExternalStore } from "react";
import { accountsEnabled } from "../features";
import { progressStore } from "../progress";
import { profileStore, readProfile } from "../storage";
import { clearDraft, trainingStores } from "../trainingStore";
import { ADULT_AGE, asNewcomer, cleanData, mergeData, type SyncData } from "./merge";
import { readMeta, updateMeta } from "./meta";

const { sessions, weights, swaps } = trainingStores;

// ───────────── Status, shown on the account page ─────────────
export type SyncStatus = "idle" | "saving" | "saved" | "offline" | "signed_out" | "adults_only" | "failed";
let status: SyncStatus = "idle";
const listeners = new Set<() => void>();
function setStatus(next: SyncStatus): SyncStatus {
  status = next;
  listeners.forEach((l) => l());
  return next;
}
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
    () => "idle",
  );
}

// ───────────── This device's copy ─────────────
function readDevice(): SyncData {
  const { profileAt, swapsAt, planResetAt, historyResetAt } = readMeta();
  return {
    profileAt, swapsAt, planResetAt, historyResetAt,
    profile: readProfile(),
    swaps: swaps.read() ?? {},
    progress: progressStore.read() ?? [],
    sessions: sessions.read() ?? [],
    weights: weights.read() ?? [],
  };
}

let applying = false; // so that our own writes are not mistaken for an edit by the user
function writeDevice(next: SyncData): boolean {
  const now = readDevice();
  const changed = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
  applying = true;
  try {
    let ok = true;
    if (changed(now.sessions, next.sessions)) ok = sessions.save(next.sessions) && ok;
    if (changed(now.progress, next.progress)) ok = progressStore.save(next.progress) && ok;
    if (changed(now.weights, next.weights)) ok = weights.save(next.weights) && ok;
    if (changed(now.swaps, next.swaps)) ok = swaps.save(next.swaps) && ok;
    if (changed(now.profile, next.profile)) {
      if (next.profile) ok = profileStore.save(next.profile) && ok;
      else profileStore.clear();
    }
    if (!ok) return false; // storage is full or blocked: do not mark it as saved
    const { profileAt, swapsAt, planResetAt, historyResetAt } = next;
    return updateMeta({ profileAt, swapsAt, planResetAt, historyResetAt });
  } finally {
    applying = false;
  }
}

function hasProgress(): boolean {
  const d = readDevice();
  return d.profile !== null || d.sessions.length > 0 || d.progress.length > 0 || d.weights.length > 0;
}

// ───────────── Saving ─────────────
let running: Promise<SyncStatus> | null = null;
let again = false;

// Sends this device's copy and takes over the combined result. Calls made while one is running are joined.
export function syncNow(): Promise<SyncStatus> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    let result: SyncStatus;
    do {
      again = false;
      result = await syncOnce().catch(() => setStatus("failed"));
    } while (again && result === "saved");
    return result;
  })().finally(() => {
    running = null;
  });
  return running;
}

async function syncOnce(): Promise<SyncStatus> {
  const { userId, signedIn, joined } = readMeta();
  if (!accountsEnabled() || !signedIn || !userId) return setStatus("idle");
  const local = () => (joined ? readDevice() : asNewcomer(readDevice()));
  const data = local();
  if (data.profile && data.profile.age < ADULT_AGE) return setStatus("adults_only"); // stays on the device
  setStatus("saving");

  let res: Response;
  try {
    res = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, data }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return setStatus("offline");
  }
  if (res.status === 401 || res.status === 409) {
    updateMeta({ signedIn: false });
    return setStatus("signed_out");
  }
  if (res.status === 403) return setStatus("adults_only");
  if (!res.ok) return setStatus("failed");
  const answer = cleanData(((await res.json()) as { data?: unknown }).data, Date.now());
  if (!answer) return setStatus("failed");

  const now = readMeta();
  if (now.userId !== userId || !now.signedIn) return setStatus("idle"); // signed out meanwhile
  // During a workout, leave the screen alone: the upload counts, the result is taken over afterwards.
  if (window.location.pathname.startsWith("/workout/")) return setStatus("saved");
  // Merge again with what is on the device NOW: something may have been logged while we waited.
  if (!writeDevice(mergeData(local(), answer))) return setStatus("failed");
  if (!joined) updateMeta({ joined: true });
  return setStatus("saved");
}

// Keep the account up to date while the app is open: after changes, when back online or back in the app.
const KEYS = ["profile", "progress", "training", "weight", "swaps"].map((k) => `levelup:changed:levelup.${k}.v1`);
export function startAutoSync(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const now = () => void syncNow();
  const soon = () => {
    if (applying) return;
    clearTimeout(timer);
    timer = setTimeout(now, 2_000);
  };
  const onVisible = () => {
    if (document.visibilityState === "visible") soon();
  };
  KEYS.forEach((k) => window.addEventListener(k, soon));
  window.addEventListener("online", soon);
  document.addEventListener("visibilitychange", onVisible);
  now();
  return () => {
    clearTimeout(timer);
    KEYS.forEach((k) => window.removeEventListener(k, soon));
    window.removeEventListener("online", soon);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

// ───────────── Signing in and out ─────────────
export type AuthError = "offline" | "slow_down" | "wrong_code" | "failed";

async function post(path: string, body: object): Promise<Response | null> {
  try {
    return await fetch(`/api/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return null;
  }
}

export async function askForCode(email: string): Promise<AuthError | null> {
  const res = await post("email-otp/send-verification-otp", { email, type: "sign-in" });
  if (!res) return "offline";
  return res.ok ? null : res.status === 429 ? "slow_down" : "failed";
}

// `replaceOther` is asked when this device still holds progress from a different account.
export async function signIn(email: string, otp: string, replaceOther: () => boolean): Promise<AuthError | "cancelled" | null> {
  const res = await post("sign-in/email-otp", { email, otp });
  if (!res) return "offline";
  if (res.status === 429) return "slow_down";
  if (res.status >= 500) return "failed";
  if (!res.ok) return "wrong_code";
  const { user } = (await res.json()) as { user: { id: string; email: string } };

  const before = readMeta();
  const other = before.userId !== undefined && before.userId !== user.id;
  if (other && hasProgress()) {
    // Never mix two people's progress, for example on a shared family phone.
    if (!replaceOther()) {
      await post("sign-out", {});
      return "cancelled";
    }
    applying = true;
    try {
      sessions.clear();
      weights.clear();
      swaps.clear();
      progressStore.clear();
      profileStore.clear();
      clearDraft();
    } finally {
      applying = false;
    }
  }
  const saved = updateMeta({
    userId: user.id, email: user.email, signedIn: true,
    ...(before.userId === user.id ? {} : { joined: false, profileAt: 0, swapsAt: 0, planResetAt: 0, historyResetAt: 0 }),
  });
  if (!saved) {
    await post("sign-out", {});
    return "failed";
  }
  await syncNow();
  return null;
}

// Progress stays on this device. We remember whose it is, so another account cannot take it over.
export async function signOut(): Promise<boolean> {
  const res = await post("sign-out", {});
  if (!res?.ok) return false; // offline: the session would stay open on the server
  updateMeta({ signedIn: false });
  setStatus("idle");
  return true;
}
