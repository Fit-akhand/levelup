"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDownIcon } from "./Icons";
import { library } from "@/data/library";
import type { SessionLog } from "@/lib/gamification";
import type { ExerciseLog, TrainingSession } from "@/lib/training";
import { clearHistory } from "@/lib/trainingStore";

const nameOf = new Map(library.map((e) => [e.id, e.name]));
const PAGE = 10;
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

function setsText(x: ExerciseLog): string {
  return x.sets.map((s) => `${s.reps}${x.unit === "seconds" ? "s" : ""}${s.kg ? `×${s.kg}kg` : ""}`).join(" · ");
}

export default function WorkoutHistory({
  sessions,
  xpLogs,
}: {
  sessions: TrainingSession[];
  xpLogs: SessionLog[];
}) {
  const [shown, setShown] = useState(PAGE);

  const older = xpLogs.filter((l) => !sessions.some((s) => s.week === l.week && s.day === l.day));
  const items = [
    ...sessions.map((s) => ({ at: s.at, title: s.title, week: s.week, day: s.day, exercises: s.exercises })),
    ...older.map((l) => ({
      at: l.completedAt,
      title: l.title,
      week: l.week,
      day: l.day,
      exercises: [] as ExerciseLog[],
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <section aria-label="Workout history" className="mt-8">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-xl font-black uppercase tracking-tight">Training logbook</h2>
        {items.length > 0 && <span className="font-mono text-xs text-muted">{items.length} SESSIONS</span>}
      </div>

      {items.length === 0 ? (
        <div className="card mt-3 p-6 text-center">
          <p className="font-display text-base font-extrabold">Logbook is empty</p>
          <p className="mt-1 text-sm text-muted">
            Open{" "}
            <Link href="/plan" className="font-bold text-accent underline underline-offset-4">
              your training plan
            </Link>{" "}
            and complete Day 1 to record your first entry.
          </p>
        </div>
      ) : (
        <div className="card mt-3 divide-y divide-line overflow-hidden">
          {items.slice(0, shown).map((s) => (
            <details key={s.at} className="group">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 transition hover:bg-surface-2/50 [&::-webkit-details-marker]:hidden">
                <span className="rounded bg-surface-2 px-2 py-1 font-mono text-[11px] font-bold text-foreground">
                  W{s.week}·D{s.day}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{s.title}</span>
                  <span className="block font-mono text-xs text-muted">{fmtDate(s.at)}</span>
                </span>
                <span className="shrink-0 text-muted transition-transform group-open:rotate-180">
                  <ChevronDownIcon size={17} />
                </span>
              </summary>
              <ul className="space-y-2 border-t border-line/60 bg-surface-2/30 px-4 py-3.5 text-sm">
                {s.exercises.map((x) => (
                  <li key={x.exerciseId} className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-bold">{nameOf.get(x.exerciseId) ?? x.exerciseId}</span>
                    <span className="font-mono text-xs text-muted">{setsText(x)}</span>
                  </li>
                ))}
                {s.exercises.length === 0 && (
                  <li className="text-xs text-muted">Individual set data was not recorded for this session.</li>
                )}
              </ul>
            </details>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap justify-between gap-3">
        {items.length > shown && (
          <button className="btn btn-ghost btn-sm" onClick={() => setShown(shown + PAGE)}>
            Load older sessions
          </button>
        )}
        {sessions.length > 0 && (
          <button
            className="rounded-lg px-2 py-1.5 text-xs font-bold text-muted hover:text-red-600 dark:hover:text-red-400"
            onClick={() => {
              if (
                window.confirm(
                  "Delete all logged sets and body-weight entries from this device? This cannot be undone.",
                )
              ) {
                clearHistory();
              }
            }}
          >
            Clear logbook
          </button>
        )}
      </div>
    </section>
  );
}
