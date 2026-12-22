"use client";
// Turns on the service worker (public/sw.js), which keeps a copy of the app for use without internet.
// Production only: in development it would serve old code while you edit.
import { useEffect } from "react";

export default function OfflineSetup() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {
      /* the app works without it, just not offline */
    });
  }, []);
  return null;
}
