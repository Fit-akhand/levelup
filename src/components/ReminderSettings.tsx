"use client";
// Choose reminder days and time. Only shown inside the Android/iPhone app.
import { useState } from "react";
import { useIsNative } from "@/lib/native";
import { saveReminders, useReminders, type Reminders } from "@/lib/reminders";

const DAYS = [
  { id: 2, label: "Mon" }, { id: 3, label: "Tue" }, { id: 4, label: "Wed" }, { id: 5, label: "Thu" },
  { id: 6, label: "Fri" }, { id: 7, label: "Sat" }, { id: 1, label: "Sun" },
];

const MESSAGES = {
  saved: "Reminders are on.",
  off: "Reminders are off.",
  denied: "Notifications are blocked. Allow them for Level Up in your phone's settings, then try again.",
  failed: "Could not set reminders. Please try again.",
};

export default function ReminderSettings() {
  const native = useIsNative();
  const saved = useReminders();
  if (!native || saved === undefined) return null;
  return <Form saved={saved} />;
}

function Form({ saved }: { saved: Reminders | null }) {
  const [days, setDays] = useState(saved?.days ?? []);
  const [time, setTime] = useState(saved?.time ?? "18:00");
  const [status, setStatus] = useState<keyof typeof MESSAGES | null>(null);

  return (
    <details className="card mt-5 p-4">
      <summary className="cursor-pointer font-bold">
        Workout reminders <span className="text-sm font-medium text-muted">{saved && saved.days.length > 0 ? `· on, ${saved.time}` : "· off"}</span>
      </summary>
      <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7">
        {DAYS.map((d) => {
          const on = days.includes(d.id);
          return (
            <button
              key={d.id}
              type="button"
              aria-pressed={on}
              onClick={() => setDays(on ? days.filter((x) => x !== d.id) : [...days, d.id])}
              className={["btn btn-sm !px-0", on ? "btn-primary" : "btn-ghost"].join(" ")}
            >
              {d.label}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <input
          type="time"
          value={time}
          onChange={(e) => e.target.value && setTime(e.target.value)}
          aria-label="Reminder time"
          className="flex-1 rounded-xl border-2 border-line bg-surface px-3 py-2 outline-none focus:border-primary"
        />
        <button type="button" className="btn btn-primary btn-sm" onClick={async () => setStatus(await saveReminders({ days, time }))}>
          Save
        </button>
      </div>
      {status && <p role="status" className="mt-3 text-sm font-semibold text-accent">{MESSAGES[status]}</p>}
      <p className="mt-3 text-xs text-muted">Choose no days to switch reminders off.</p>
    </details>
  );
}
