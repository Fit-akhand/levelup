"use client";
// Things to do once when the app opens, on the web and inside the phone apps.
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isNative, restoreIfEmpty, useIsNative } from "@/lib/native";
import { accountsEnabled } from "@/lib/features";
import { useProfile } from "@/lib/storage";

export default function AppSetup() {
  const router = useRouter();
  const pathname = usePathname();
  const native = useIsNative();
  const hasProfile = !!useProfile();
  const [restored, setRestored] = useState(false); // saved data has been checked

  useEffect(() => {
    if (isNative()) {
      void restoreIfEmpty().finally(() => setRestored(true));
      let remove: (() => void) | undefined;
      let stopped = false;
      // Android back button: go back a screen, or leave the app from the first screen.
      void import("@capacitor/app").then(async ({ App }) => {
        const handle = await App.addListener("backButton", ({ canGoBack }) => {
          if (canGoBack) window.history.back();
          else void App.exitApp();
        });
        if (stopped) void handle.remove();
        else remove = () => void handle.remove();
      }).catch(() => {
        /* the phone's default back button still works */
      });
      return () => {
        stopped = true;
        remove?.();
      };
    }
    // Web: the service worker (public/sw.js) keeps a copy of the app for use without internet.
    // Production only: in development it would serve old code while you edit.
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {
        /* the app works without it, just not offline */
      });
    }
  }, []);

  // Signed-in people: keep the account up to date. Loaded only when accounts are on.
  // Runs again on every page change, which also takes over new data after a workout.
  useEffect(() => {
    if (!accountsEnabled()) return;
    let stop: (() => void) | undefined;
    let stopped = false;
    void import("@/lib/sync/account").then(({ startAutoSync }) => {
      if (!stopped) stop = startAutoSync();
    }).catch(() => {
      /* the progress is safe on this device; we try again on the next page */
    });
    return () => {
      stopped = true;
      stop?.();
    };
  }, [pathname]);

  // Phone apps: keep the clock and battery icons readable when the user picks light or dark in our app.
  useEffect(() => {
    if (!isNative()) return;
    const root = document.documentElement;
    const apply = () =>
      void import("@capacitor/core")
        .then(({ SystemBars, SystemBarsStyle }) =>
          // "Dark" means a dark app, so light icons.
          SystemBars.setStyle({ style: root.dataset.theme === "dark" ? SystemBarsStyle.Dark : SystemBarsStyle.Light }),
        )
        .catch(() => {
          /* cosmetic only */
        });
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  // The welcome page is for new people. In the phone app, everyone else goes straight to their plan.
  useEffect(() => {
    if (native && hasProfile && pathname === "/") router.replace("/plan");
  }, [native, hasProfile, pathname, router]);

  // Phone apps: the launch screen stays up until the right page is ready, so nothing blank or wrong flashes by.
  const redirecting = hasProfile && pathname === "/";
  useEffect(() => {
    if (!native || !restored || redirecting) return;
    void import("@capacitor/splash-screen")
      .then(async ({ SplashScreen }) => {
        // Two frames: the page has been painted, not only prepared. Otherwise the dark window behind it flashes.
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        await SplashScreen.hide();
      })
      .catch(() => {
        /* it hides by itself after a few seconds (capacitor.config.ts) */
      });
  }, [native, restored, redirecting]);

  return null;
}
