"use client";

import { useState } from "react";
import { AvoidPicker, BudgetPicker, DietPrefPicker } from "./DietChoices";
import { updateProfile } from "@/lib/storage";
import type { Allergen, Budget, DietPref, UserProfile } from "@/lib/types";

export default function DietSetup({ profile, onDone }: { profile: UserProfile; onDone?: () => void }) {
  const [diet, setDiet] = useState<DietPref | "">(profile.diet ?? "");
  const [budget, setBudget] = useState<Budget | "">(profile.budget ?? "");
  const [avoid, setAvoid] = useState<Allergen[]>(profile.avoid ?? []);
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (!diet) return setError("Choose what you eat.");
    if (!budget) return setError("Choose a daily budget.");
    if (!updateProfile({ diet, budget, avoid })) {
      return setError("Could not save preferences. Check if browser storage is blocked.");
    }
    onDone?.();
  }

  return (
    <div className="mx-auto w-full max-w-xl px-5 py-8 animate-rise">
      <div className="card p-5 sm:p-7">
        <p className="kicker text-accent">Nutrition Calibration</p>
        <h1 className="mt-1 text-2xl font-black uppercase tracking-tight sm:text-3xl">Configure your kitchen</h1>
        <p className="mt-1 text-sm text-muted">
          Three settings so your 7-day Indian meal plan matches your household food and budget.
        </p>

        <div className="mt-6 space-y-6">
          <div>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">Food Preference</h2>
            <DietPrefPicker
              value={diet}
              onChange={(v) => {
                setDiet(v);
                setError(null);
              }}
            />
          </div>

          <div>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">Daily Food Budget</h2>
            <BudgetPicker
              value={budget}
              onChange={(v) => {
                setBudget(v);
                setError(null);
              }}
            />
          </div>

          <div>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">Allergies / Exclusions</h2>
            <AvoidPicker value={avoid} onChange={setAvoid} />
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-700 dark:text-red-300"
          >
            {error}
          </p>
        )}

        <div className="mt-6 flex gap-3 border-t border-line pt-5">
          {onDone && (
            <button type="button" onClick={onDone} className="btn btn-ghost">
              Cancel
            </button>
          )}
          <button type="button" onClick={save} className="btn btn-primary flex-1">
            Save meal blueprint
          </button>
        </div>
      </div>
    </div>
  );
}
