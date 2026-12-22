"use client";
// "Swap exercise" button + list of fair replacements. The choice is remembered for the whole plan.
import { useState } from "react";
import { library } from "@/data/library";
import { alternatives } from "@/lib/engine/swap";
import { setSwap } from "@/lib/trainingStore";
import type { PlannedExercise, UserProfile } from "@/lib/types";

const byId = new Map(library.map((e) => [e.id, e]));

export default function SwapExercise({ planned, dayIds, profile }: { planned: PlannedExercise; dayIds: string[]; profile: UserProfile }) {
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
      <button type="button" className="btn btn-ghost btn-sm" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Cancel" : "Swap exercise"}
      </button>
      {open && (
        <div className="card mt-3 p-2 text-left">
          <p className="px-2 py-1 text-xs text-muted">These train the same movement. Your choice stays in your plan.</p>
          <ul>
            {original && (
              <li>
                <button type="button" className="w-full rounded-xl px-2 py-2.5 text-left hover:bg-tint" onClick={() => choose(null)}>
                  <span className="block font-semibold">{original.name}</span>
                  <span className="block text-xs text-muted">Back to the original</span>
                </button>
              </li>
            )}
            {options.map((o) => (
              <li key={o.id}>
                <button type="button" className="w-full rounded-xl px-2 py-2.5 text-left hover:bg-tint" onClick={() => choose(o.id)}>
                  <span className="block font-semibold">{o.name}</span>
                  <span className="block text-xs text-muted">
                    {o.equipment.join(", ") === "none" ? "No equipment" : `Needs: ${o.equipment.join(", ")}`} · {o.muscles.join(", ")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {options.length === 0 && <p className="px-2 py-2 text-sm text-muted">No other option fits your level and place yet.</p>}
        </div>
      )}
    </div>
  );
}
