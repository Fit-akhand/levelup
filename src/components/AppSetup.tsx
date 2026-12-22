"use client";
// Things to do once when the app opens, on the web and inside the phone apps.
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isNative, restoreIfEmpty, useIsNative } from "@/lib/native";
import { useProfile } from "@/lib/storage";

export default function AppSetup() {
  const router = useRouter();
  const pathname = usePathname();
  const native = useIsNative();
  const hasProfile = !!useProfile();

  useEffect(() => {
    if (isNative()) {
      void restoreIfEmpty();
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

  // The welcome page is for new people. In the phone app, everyone else goes straight to their plan.
  useEffect(() => {
    if (native && hasProfile && pathname === "/") router.replace("/plan");
  }, [native, hasProfile, pathname, router]);

  return null;
}
