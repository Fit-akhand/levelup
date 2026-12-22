"use client";
// Every workout done, newest first. Tap one to see each set.
import { useState } from "react";
import Link from "next/link";
import { ChevronDownIcon } from "./Icons";
import { library } from "@/data/library";
import type { SessionLog } from "@/lib/gamification";
import type { ExerciseLog, TrainingSession } from "@/lib/training";
import { clearHistory } from "@/lib/trainingStore";

const nameOf = new Map(library.map((e) => [e.id, e.name]));
const PAGE = 10;
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

function setsText(x: ExerciseLog): string {
  return x.sets.map((s) => `${s.reps}${x.unit === "seconds" ? "s" : ""}${s.kg ? ` × ${s.kg} kg` : ""}`).join(", ");
}

export default function WorkoutHistory({ sessions, xpLogs }: { sessions: TrainingSession[]; xpLogs: SessionLog[] }) {
  const [shown, setShown] = useState(PAGE);

  // Workouts finished before set logging existed only have an XP entry. Show those too.
  const older = xpLogs.filter((l) => !sessions.some((s) => s.week === l.week && s.day === l.day));
  const items = [
    ...sessions.map((s) => ({ at: s.at, title: s.title, week: s.week, day: s.day, exercises: s.exercises })),
    ...older.map((l) => ({ at: l.completedAt, title: l.title, week: l.week, day: l.day, exercises: [] as ExerciseLog[] })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <section aria-label="Workout history">
      <h2 className="mt-8 text-xl font-extrabold tracking-tight">Workout history</h2>
      {items.length === 0 ? (
        <p className="card mt-3 p-5 text-center text-muted">
          No workouts yet. Open{" "}
          <Link href="/plan" className="font-semibold text-accent underline underline-offset-4">
            your plan
          </Link>{" "}
          and press Start on a day.
        </p>
      ) : (
        <div className="card mt-3 divide-y divide-line">
          {items.slice(0, shown).map((s) => (
            <details key={s.at} className="group">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{s.title}</span>
                  <span className="block text-xs text-muted">
                    {fmtDate(s.at)} · Week {s.week}, day {s.day}
                  </span>
                </span>
                <span className="shrink-0 text-muted transition-transform group-open:rotate-180">
                  <ChevronDownIcon size={18} />
                </span>
              </summary>
              <ul className="space-y-1.5 px-4 pb-4 text-sm">
                {s.exercises.map((x) => (
                  <li key={x.exerciseId}>
                    <span className="font-semibold">{nameOf.get(x.exerciseId) ?? x.exerciseId}</span>{" "}
                    <span className="text-muted">{setsText(x)}</span>
                  </li>
                ))}
                {s.exercises.length === 0 && <li className="text-muted">Sets were not recorded for this workout.</li>}
              </ul>
            </details>
          ))}
        </div>
      )}
      <div className="mt-3 flex flex-wrap justify-between gap-3">
        {items.length > shown && (
          <button className="btn btn-ghost btn-sm" onClick={() => setShown(shown + PAGE)}>
            Show more
          </button>
        )}
        {sessions.length > 0 && (
          <button
            className="rounded-lg px-2 py-2 text-sm font-semibold text-muted hover:text-foreground"
            onClick={() => {
              if (window.confirm("Delete all logged sets and body weights from this device? This cannot be undone.")) clearHistory();
            }}
          >
            Delete history
          </button>
        )}
      </div>
    </section>
  );
}
