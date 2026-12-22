"use client";

import { useState } from "react";
import { useIsNative } from "@/lib/native";
import { saveReminders, useReminders, type Reminders } from "@/lib/reminders";

const DAYS = [
  { id: 2, label: "Mon" },
  { id: 3, label: "Tue" },
  { id: 4, label: "Wed" },
  { id: 5, label: "Thu" },
  { id: 6, label: "Fri" },
  { id: 7, label: "Sat" },
  { id: 1, label: "Sun" },
];

const MESSAGES = {
  saved: "Training reminders scheduled.",
  off: "Reminders turned off.",
  denied: "Notifications are blocked. Enable them for Level Up in device settings.",
  failed: "Could not schedule reminders. Please try again.",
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
      <summary className="cursor-pointer text-sm font-bold">
        Training Reminders{" "}
        <span className="font-mono text-xs font-medium text-muted">
          {saved && saved.days.length > 0 ? `· ACTIVE (${saved.time})` : "· OFF"}
        </span>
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
          className="input-field flex-1 py-2 font-mono text-sm"
        />
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={async () => setStatus(await saveReminders({ days, time }))}
        >
          Save
        </button>
      </div>
      {status && (
        <p role="status" className="mt-3 text-xs font-semibold text-forest">
          {MESSAGES[status]}
        </p>
      )}
      <p className="mt-2 text-xs text-muted">Deselect all days to turn reminders off.</p>
    </details>
  );
}
