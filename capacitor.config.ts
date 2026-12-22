// Settings for the Android and iPhone apps. Capacitor puts our web app inside a real native app.
/// <reference types="@capacitor/splash-screen" />
import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.fitakhand.levelup", // PERMANENT once published in a store: decide before the first release
  appName: "Level Up",
  webDir: "out",
  backgroundColor: "#0e0e0c",
  plugins: {
    // The app hides the launch screen itself as soon as it is ready (src/components/AppSetup.tsx).
    // If that ever fails, it disappears after 4 seconds instead of staying forever.
    SplashScreen: { launchAutoHide: true, launchShowDuration: 4000, launchFadeOutDuration: 0 },
  },
};

export default config;
