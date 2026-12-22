// Workout reminders. The phone itself shows them, so they need no server and work offline.
import type { LocalNotificationSchema } from "@capacitor/local-notifications";
import { createLocalStore } from "./localStore.ts";

export interface Reminders {
  days: number[]; // 1 = Sunday ... 7 = Saturday (the numbering phones use)
  time: string; // "18:30"
}

export function parseReminders(raw: string | null): Reminders | null {
  try {
    const r = JSON.parse(raw ?? "null") as Reminders | null;
    const ok = r && Array.isArray(r.days) && r.days.every((d) => Number.isInteger(d) && d >= 1 && d <= 7) && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time);
    return ok ? r : null;
  } catch {
    return null;
  }
}

const store = createLocalStore<Reminders>("levelup.reminders.v1", parseReminders);
export const useReminders = store.useValue;

const FIRST_ID = 100; // one notification per weekday: ids 101 to 107
export const ALL_IDS = [1, 2, 3, 4, 5, 6, 7].map((d) => ({ id: FIRST_ID + d }));

// Friendly, never guilt-tripping: missing a day is fine.
export function toNotifications({ days, time }: Reminders): LocalNotificationSchema[] {
  const [hour, minute] = time.split(":").map(Number);
  return [...new Set(days)].map((weekday) => ({
    id: FIRST_ID + weekday,
    title: "Workout time",
    body: "Your plan is ready when you are.",
    schedule: { on: { weekday, hour, minute } },
  }));
}

export async function saveReminders(r: Reminders): Promise<"saved" | "off" | "denied" | "failed"> {
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    if (r.days.length > 0 && (await LocalNotifications.requestPermissions()).display !== "granted") return "denied";
    await LocalNotifications.cancel({ notifications: ALL_IDS });
    if (r.days.length > 0) await LocalNotifications.schedule({ notifications: toNotifications(r) });
    store.save(r);
    return r.days.length > 0 ? "saved" : "off";
  } catch {
    return "failed";
  }
}
