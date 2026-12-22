"use client";

import { useState } from "react";
import { ShuffleIcon } from "./Icons";
import { library } from "@/data/library";
import { alternatives } from "@/lib/engine/swap";
import { setSwap } from "@/lib/trainingStore";
import type { PlannedExercise, UserProfile } from "@/lib/types";

const byId = new Map(library.map((e) => [e.id, e]));

export default function SwapExercise({
  planned,
  dayIds,
  profile,
}: {
  planned: PlannedExercise;
  dayIds: string[];
  profile: UserProfile;
}) {
  const [open, setOpen] = useState(false);
  const current = byId.get(planned.exerciseId);
  if (!current) return null;

  const originalId = planned.swappedFrom ?? planned.exerciseId;
  const original = planned.swappedFrom ? byId.get(planned.swappedFrom) : undefined;
  const options = open ? alternatives(current, profile, dayIds, library).filter((o) => o.id !== original?.id) : [];

  function choose(id: string | null) {
    setSwap(originalId, id);
    setOpen(false);
  }

  return (
    <div>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <ShuffleIcon size={14} /> {open ? "Close swaps" : "Swap movement"}
      </button>
      {open && (
        <div className="mt-2.5 rounded-xl border border-line bg-surface p-2.5 text-left">
          <p className="px-2 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
            Same movement pattern · Saved to plan
          </p>
          <ul className="mt-1 divide-y divide-line">
            {original && (
              <li>
                <button
                  type="button"
                  className="w-full rounded-lg px-2.5 py-2 text-left transition hover:bg-surface-2"
                  onClick={() => choose(null)}
                >
                  <span className="block text-sm font-bold text-accent">↺ {original.name}</span>
                  <span className="block text-xs text-muted">Restore original prescription</span>
                </button>
              </li>
            )}
            {options.map((o) => (
              <li key={o.id}>
                <button
                  type="button"
                  className="w-full rounded-lg px-2.5 py-2 text-left transition hover:bg-surface-2"
                  onClick={() => choose(o.id)}
                >
                  <span className="block text-sm font-bold">{o.name}</span>
                  <span className="block text-xs text-muted">
                    {o.equipment.join(", ") === "none" ? "Bodyweight" : `Gear: ${o.equipment.join(", ")}`} ·{" "}
                    {o.muscles.join(", ")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {options.length === 0 && (
            <p className="px-2.5 py-2 text-xs text-muted">No alternate movements match your space and level.</p>
          )}
        </div>
      )}
    </div>
  );
}
