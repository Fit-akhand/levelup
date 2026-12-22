// A short beep when a timer ends, made in code (no audio file to download, works offline).
import { isNative } from "./native";
import { createLocalStore } from "./localStore";

const muted = createLocalStore<boolean>("levelup.muted.v1", (raw) => raw === "true");
export const useMuted = muted.useValue;
export const setMuted = muted.save;

let ctx: AudioContext | null = null;

// Browsers only allow sound after a tap, so the player calls this when the user presses a button.
export function unlockSound(): void {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
  } catch {
    /* no audio support */
  }
}

// Buzz (most Android phones) and beep twice.
export function alertUser(): void {
  try {
    // iPhones ignore navigator.vibrate, so the apps use the phone's own vibration.
    if (isNative()) void import("@capacitor/haptics").then(({ Haptics }) => Haptics.vibrate({ duration: 200 })).catch(() => {});
    else navigator.vibrate?.(200);
  } catch {
    /* not supported */
  }
  if (!ctx || muted.read()) return;
  for (const delay of [0, 0.25]) {
    const start = ctx.currentTime + delay;
    const tone = ctx.createOscillator();
    const volume = ctx.createGain();
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0.2, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
    tone.connect(volume).connect(ctx.destination);
    tone.start(start);
    tone.stop(start + 0.2);
  }
}
