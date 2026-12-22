// The user's profile, saved on their own device. It only leaves the device if an adult signs in to an
// account (see sync/). Without an account, and always for under-18s, nothing is sent to a server.
import { createLocalStore } from "./localStore";
import { parseProfile } from "./savedData";
import { touch } from "./sync/meta";
import type { UserProfile } from "./types";

const store = createLocalStore<UserProfile>("levelup.profile.v1", parseProfile);

export const readProfile = store.read;
export function saveProfile(p: UserProfile): boolean {
  if (!store.save(p)) return false;
  touch("profileAt");
  return true;
}
export function clearProfile(): void {
  store.clear();
  touch("profileAt");
}
export const useProfile = store.useValue;
export const profileStore = store; // for sync/ only: writes here do not count as an edit by the user

// Change a few fields of the saved profile (e.g. food preferences) without touching the rest.
export function updateProfile(patch: Partial<UserProfile>): boolean {
  const current = store.read();
  return current ? saveProfile({ ...current, ...patch }) : false;
}

// Which training week the user is on (1, 2, 3...), counted from the day they started.
export function weekSince(startedAt: string): number {
  const days = (Date.now() - new Date(startedAt).getTime()) / 86_400_000;
  return Math.max(1, Math.floor(days / 7) + 1);
}
