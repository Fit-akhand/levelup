"use client";
// "Am I getting stronger?" Pick an exercise, see the best set of every session.
import { useMemo, useState } from "react";
import LineChart from "./LineChart";
import { library } from "@/data/library";
import { adapts, exerciseSeries, fmtMeasure, type TrainingSession } from "@/lib/training";

const byId = new Map(library.map((e) => [e.id, e]));

export default function ExerciseProgress({ sessions }: { sessions: TrainingSession[] }) {
  // Exercises done, most practised first.
  const options = useMemo(() => {
    const count = new Map<string, number>();
    for (const s of sessions) for (const x of s.exercises) count.set(x.exerciseId, (count.get(x.exerciseId) ?? 0) + 1);
    return [...count.entries()]
      .sort((a, b) => b[1] - a[1])
      .flatMap(([id]) => {
        const e = byId.get(id);
        return e && adapts(e) ? [e] : [];
      });
  }, [sessions]);
  const [picked, setPicked] = useState<string | null>(null);

  if (options.length === 0) return null;
  const id = options.some((o) => o.id === picked) ? picked! : options[0].id;
  const { measure, points } = exerciseSeries(sessions, id);
  const what = measure === "kg" ? "Heaviest set" : measure === "seconds" ? "Longest set" : "Most reps in a set";

  return (
    <section aria-label="Exercise progress">
      <h2 className="mt-8 text-xl font-extrabold tracking-tight">Exercise progress</h2>
      <div className="card mt-3 p-4">
        <select
          value={id}
          onChange={(e) => setPicked(e.target.value)}
          aria-label="Exercise"
          className="mb-4 w-full rounded-xl border-2 border-line bg-surface px-3 py-2.5 font-semibold outline-none focus:border-primary"
        >
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        <p className="text-xs font-medium text-muted">{what}</p>
        <LineChart
          points={points.map((p) => ({ t: Date.parse(p.at), value: p.value }))}
          format={(v) => fmtMeasure(v, measure)}
          label={`${byId.get(id)?.name}, ${what.toLowerCase()}`}
        />
        {points.length === 1 && <p className="mt-2 text-sm text-muted">Do it once more to see your line grow.</p>}
      </div>
    </section>
  );
}
