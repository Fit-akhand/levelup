"use client";

import { useMemo, useState } from "react";
import LineChart from "./LineChart";
import { library } from "@/data/library";
import { adapts, exerciseSeries, fmtMeasure, type TrainingSession } from "@/lib/training";

const byId = new Map(library.map((e) => [e.id, e]));

export default function ExerciseProgress({ sessions }: { sessions: TrainingSession[] }) {
  const options = useMemo(() => {
    const count = new Map<string, number>();
    for (const s of sessions) {
      for (const x of s.exercises) count.set(x.exerciseId, (count.get(x.exerciseId) ?? 0) + 1);
    }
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
  const what = measure === "kg" ? "Top Working Load" : measure === "seconds" ? "Longest Hold" : "Best Rep Set";

  return (
    <section aria-label="Exercise progress" className="mt-8">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-xl font-black uppercase tracking-tight">Strength progression</h2>
        <span className="font-mono text-xs text-muted">{what}</span>
      </div>
      <div className="card mt-3 p-4 sm:p-5">
        <select
          value={id}
          onChange={(e) => setPicked(e.target.value)}
          aria-label="Exercise"
          className="input-field mb-4 py-2.5 text-sm font-bold"
        >
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        <LineChart
          points={points.map((p) => ({ t: Date.parse(p.at), value: p.value }))}
          format={(v) => fmtMeasure(v, measure)}
          label={`${byId.get(id)?.name}, ${what.toLowerCase()}`}
        />
        {points.length === 1 && (
          <p className="mt-2 text-xs text-muted">Log one more session with this movement to plot your trend line.</p>
        )}
      </div>
    </section>
  );
}
