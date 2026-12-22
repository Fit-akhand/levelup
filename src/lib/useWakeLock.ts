// Keeps the phone screen on while a workout is running.
import { useEffect } from "react";
import { isNative } from "./native";

export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    if (isNative()) {
      const keepAwake = (on: boolean) =>
        void import("@capacitor-community/keep-awake").then(({ KeepAwake }) => (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep())).catch(() => {});
      keepAwake(true);
      return () => keepAwake(false);
    }
    if (!("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let stopped = false;

    async function request() {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (stopped) void next.release();
        else lock = next;
      } catch {
        /* battery saver can refuse; the workout still works */
      }
    }
    void request();
    // The browser drops the lock when the user leaves the tab, so ask again when they return.
    document.addEventListener("visibilitychange", request);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, [active]);
}
