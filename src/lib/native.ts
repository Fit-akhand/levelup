// Are we inside the Android/iPhone app, or in a normal browser?
// Native features are loaded with import() only when needed, so the website stays small.
import { useSyncExternalStore } from "react";
import { Capacitor } from "@capacitor/core";

export const isNative = () => Capacitor.isNativePlatform();

const never = () => () => {};
export function useIsNative(): boolean {
  return useSyncExternalStore(never, isNative, () => false);
}

// ───────────── Safety copy of saved data ─────────────
// Phones may delete a web view's localStorage when space runs low. In the apps we therefore keep
// a second copy in the phone's own app storage, and put it back if localStorage comes up empty.

const PREFIX = "levelup.";

export function mirror(key: string, raw: string | null): void {
  if (!isNative()) return;
  void import("@capacitor/preferences")
    .then(({ Preferences }) => (raw === null ? Preferences.remove({ key }) : Preferences.set({ key, value: raw })))
    .catch(() => {
      /* the main copy in localStorage is still there */
    });
}

export async function restoreIfEmpty(): Promise<void> {
  if (!isNative()) return;
  try {
    // Only when everything is gone. Otherwise localStorage is the newer copy.
    if (Object.keys(localStorage).some((k) => k.startsWith(PREFIX))) return;
    const { Preferences } = await import("@capacitor/preferences");
    const { keys } = await Preferences.keys();
    for (const key of keys.filter((k) => k.startsWith(PREFIX))) {
      const { value } = await Preferences.get({ key });
      if (value === null) continue;
      localStorage.setItem(key, value);
      window.dispatchEvent(new Event(`levelup:changed:${key}`)); // see localStore.ts
    }
  } catch {
    /* nothing to restore */
  }
}
