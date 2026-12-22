// Settings for the Android and iPhone apps. Capacitor puts our web app inside a real native app.
import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.fitakhand.levelup", // PERMANENT once published in a store: decide before the first release
  appName: "Level Up",
  webDir: "out",
  backgroundColor: "#0a0f0d",
};

export default config;
