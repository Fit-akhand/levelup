"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Choice from "./Choice";
import { AvoidPicker, BudgetPicker, DietPrefPicker } from "./DietChoices";
import { ArrowLeftIcon, ArrowRightIcon, ShieldIcon } from "./Icons";
import type { Allergen, Budget, DietPref, Goal, Level, Place, UserProfile } from "@/lib/types";
import { isTeen, maxDaysFor } from "@/lib/engine/rules";
import { accountsEnabled } from "@/lib/features";
import { saveProfile } from "@/lib/storage";
import { LEVEL_HINT, LEVEL_LABEL, PLACE_HINT, PLACE_LABEL, goalHint, goalLabel } from "@/lib/labels";

type Sex = UserProfile["sex"];

interface Draft {
  age: string;
  sex: Sex | "";
  heightCm: string;
  weightKg: string;
  goal: Goal | "";
  level: Level | "";
  place: Place | "";
  days: number;
  diet: DietPref | "";
  budget: Budget | "";
  avoid: Allergen[];
}

const EMPTY: Draft = {
  age: "",
  sex: "",
  heightCm: "",
  weightKg: "",
  goal: "",
  level: "",
  place: "",
  days: 0,
  diet: "",
  budget: "",
  avoid: [],
};

const CHAPTERS = [
  {
    code: "01",
    label: "Baseline",
    title: "Athlete baseline",
    subtitle: "Calibrates safe weekly volume and tracks your progress locally on this device.",
  },
  {
    code: "02",
    label: "Objective",
    title: "Goal & training background",
    subtitle: "Determines rep ranges, rest periods, and exercise complexity.",
  },
  {
    code: "03",
    label: "Schedule",
    title: "Space & weekly cadence",
    subtitle: "We only prescribe movements that fit your room, gear, and recovery window.",
  },
  {
    code: "04",
    label: "Nutrition",
    title: "Indian meal blueprint",
    subtitle: "Builds practical 7-day Indian meals matched to your plate and daily budget.",
  },
] as const;

const MIN_AGE = 15;

function validate(step: number, d: Draft): string | null {
  switch (step) {
    case 0: {
      const age = Number(d.age);
      if (!d.age || !Number.isInteger(age)) return "Enter your age in years.";
      if (age < MIN_AGE) return `Level Up is built for ages ${MIN_AGE} and above.`;
      if (age > 80) return "Please enter an age of 80 or less.";
      if (!d.sex) return "Select male, female, or other.";
      const h = Number(d.heightCm);
      const w = Number(d.weightKg);
      if (!(h >= 120 && h <= 220)) return "Height must be between 120 and 220 cm.";
      if (!(w >= 30 && w <= 200)) return "Weight must be between 30 and 200 kg.";
      return null;
    }
    case 1:
      if (!d.goal) return "Choose your primary training goal.";
      if (!d.level) return "Choose your current experience level.";
      return null;
    case 2:
      if (!d.place) return "Choose where you train.";
      if (!d.days) return "Choose how many days per week you can train.";
      return null;
    case 3:
      if (!d.diet) return "Choose your dietary preference.";
      if (!d.budget) return "Choose your approximate daily food budget.";
      return null;
    default:
      return null;
  }
}

export default function Onboarding() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [error, setError] = useState<string | null>(null);

  const age = Number(draft.age);
  const teen = draft.age !== "" && age >= MIN_AGE && isTeen(age);
  const maxDays = maxDaysFor(draft.level || "beginner", age || 25);
  const isLast = step === CHAPTERS.length - 1;
  const current = CHAPTERS[step];

  function update(patch: Partial<Draft>) {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      const max = maxDaysFor(next.level || "beginner", Number(next.age) || 25);
      if (next.days > max) next.days = 0;
      return next;
    });
    setError(null);
  }

  // Each step starts at the top; otherwise the page keeps its scroll position and hides the title.
  function goTo(n: number) {
    setStep(n);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function next() {
    const problem = validate(step, draft);
    if (problem) return setError(problem);
    if (!isLast) return goTo(step + 1);

    const profile: UserProfile = {
      age: Number(draft.age),
      sex: draft.sex as Sex,
      heightCm: Number(draft.heightCm),
      weightKg: Number(draft.weightKg),
      goal: draft.goal as Goal,
      level: draft.level as Level,
      place: draft.place as Place,
      daysPerWeek: draft.days,
      startedAt: new Date().toISOString(),
      diet: draft.diet as DietPref,
      budget: draft.budget as Budget,
      avoid: draft.avoid,
    };
    if (!saveProfile(profile)) {
      return setError("Could not save your profile. Check if private browsing is blocking local storage.");
    }
    router.push("/plan");
  }

  function back() {
    setError(null);
    goTo(Math.max(0, step - 1));
  }

  return (
    <div className="mx-auto w-full max-w-xl px-5 py-8 sm:py-12">
      {/* Segmented Chapter Indicator */}
      <div className="mb-7">
        <div className="flex items-center justify-between">
          <span className="kicker text-accent">
            Chapter {current.code} / 0{CHAPTERS.length} · {current.label}
          </span>
          <span className="font-mono text-xs font-semibold text-muted">
            {Math.round(((step + 1) / CHAPTERS.length) * 100)}%
          </span>
        </div>
        <div
          className="mt-2.5 grid grid-cols-4 gap-1.5"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={CHAPTERS.length}
          aria-valuenow={step + 1}
          aria-label="Program setup progress"
        >
          {CHAPTERS.map((ch, idx) => (
            <div
              key={ch.code}
              className={[
                "h-1.5 rounded-full transition-colors duration-300",
                idx <= step ? "bg-primary" : "bg-line",
              ].join(" ")}
            />
          ))}
        </div>
      </div>

      <div key={step} className="card animate-rise p-5 sm:p-7">
        <h1 className="text-2xl font-black uppercase tracking-tight sm:text-3xl">{current.title}</h1>
        <p className="mt-1 text-sm text-muted">{current.subtitle}</p>
        {step === 0 && accountsEnabled() && (
          <p className="mt-2 text-sm text-muted">
            Used Level Up before?{" "}
            <Link href="/account" className="font-bold text-foreground underline underline-offset-4">
              Sign in to get your plan back
            </Link>
          </p>
        )}

        <form
          className="mt-6 space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
        >
          {/* CHAPTER 1: Baseline */}
          {step === 0 && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">Age (yrs)</span>
                  <input
                    inputMode="numeric"
                    value={draft.age}
                    onChange={(e) => update({ age: e.target.value.replace(/\D/g, "").slice(0, 2) })}
                    placeholder="18"
                    className="input-field font-mono text-lg font-bold"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">Height (cm)</span>
                  <input
                    inputMode="numeric"
                    value={draft.heightCm}
                    onChange={(e) => update({ heightCm: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                    placeholder="170"
                    className="input-field font-mono text-lg font-bold"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">Weight (kg)</span>
                  <input
                    inputMode="decimal"
                    value={draft.weightKg}
                    onChange={(e) => update({ weightKg: e.target.value.replace(/[^\d.]/g, "").slice(0, 5) })}
                    placeholder="62"
                    className="input-field font-mono text-lg font-bold"
                  />
                </label>
              </div>

              <div>
                <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted">Sex</span>
                <div role="radiogroup" aria-label="Sex" className="grid grid-cols-3 gap-2.5">
                  {(["male", "female", "other"] as Sex[]).map((s) => (
                    <Choice
                      key={s}
                      compact
                      label={s === "other" ? "Other" : s === "male" ? "Male" : "Female"}
                      selected={draft.sex === s}
                      onSelect={() => update({ sex: s })}
                    />
                  ))}
                </div>
              </div>

              {teen && (
                <div className="flex items-start gap-3 rounded-xl border border-forest/30 bg-forest-soft p-3.5 text-xs leading-relaxed text-foreground">
                  <span className="mt-0.5 shrink-0 text-forest">
                    <ShieldIcon size={18} />
                  </span>
                  <p>
                    <strong className="font-bold text-forest">Teen-Safe Protocol Active:</strong> Under-18 programs use
                    technique-first progressions, capped training days, and balanced meal habits with zero calorie
                    deficits. Check with a parent or guardian before starting.
                  </p>
                </div>
              )}
            </>
          )}

          {/* CHAPTER 2: Goal & Experience */}
          {step === 1 && (
            <>
              <div>
                <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted">Primary Goal</span>
                <div role="radiogroup" aria-label="Goal" className="space-y-2">
                  {(["muscle_gain", "fat_loss", "stay_fit", "flexibility"] as Goal[]).map((g) => (
                    <Choice
                      key={g}
                      label={goalLabel(g, teen)}
                      hint={goalHint(g, teen)}
                      selected={draft.goal === g}
                      onSelect={() => update({ goal: g })}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted">
                  Training Experience
                </span>
                <div role="radiogroup" aria-label="Level" className="grid gap-2 sm:grid-cols-2">
                  {(["beginner", "intermediate"] as Level[]).map((l) => (
                    <Choice
                      key={l}
                      label={LEVEL_LABEL[l]}
                      hint={LEVEL_HINT[l]}
                      selected={draft.level === l}
                      onSelect={() => update({ level: l })}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          {/* CHAPTER 3: Space & Days */}
          {step === 2 && (
            <>
              <div>
                <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted">
                  Training Space
                </span>
                <div role="radiogroup" aria-label="Place" className="space-y-2">
                  {(["gym", "home", "yoga"] as Place[]).map((p) => (
                    <Choice
                      key={p}
                      label={PLACE_LABEL[p]}
                      hint={PLACE_HINT[p]}
                      selected={draft.place === p}
                      onSelect={() => update({ place: p })}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-baseline justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted">Days Per Week</span>
                  {draft.days > 0 && (
                    <span className="font-mono text-xs font-bold text-accent">
                      {draft.days} days · {7 - draft.days} rest days
                    </span>
                  )}
                </div>
                <div role="radiogroup" aria-label="Days per week" className="grid grid-cols-5 gap-2">
                  {[2, 3, 4, 5, 6].map((n) => (
                    <Choice
                      key={n}
                      compact
                      label={`${n}d`}
                      selected={draft.days === n}
                      disabled={n > maxDays}
                      onSelect={() => update({ days: n })}
                    />
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted">
                  {maxDays < 6
                    ? `Capped at ${maxDays} days/week for your ${teen ? "age & " : ""}level so joints and muscles recover properly.`
                    : "Muscles adapt on recovery days—pick a schedule you can hit every single week."}
                </p>
              </div>
            </>
          )}

          {/* CHAPTER 4: Nutrition */}
          {step === 3 && (
            <>
              <div>
                <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted">Food Plate</span>
                <DietPrefPicker value={draft.diet} onChange={(diet) => update({ diet })} />
              </div>

              <div>
                <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted">
                  Daily Food Budget
                </span>
                <BudgetPicker value={draft.budget} onChange={(budget) => update({ budget })} />
              </div>

              <div>
                <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted">
                  Allergies / Exclusions
                </span>
                <AvoidPicker value={draft.avoid} onChange={(avoid) => update({ avoid })} />
              </div>

              {/* Athlete Dossier Summary Strip */}
              {draft.goal && draft.place && draft.days > 0 && (
                <div className="well flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                  <span className="font-bold text-foreground">Program Ready:</span>
                  <span className="font-mono text-muted">
                    {PLACE_LABEL[draft.place]} · {draft.days}d/wk · {goalLabel(draft.goal, teen)}
                  </span>
                </div>
              )}
            </>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-700 dark:text-red-300"
            >
              {error}
            </p>
          )}

          <div className="flex items-center gap-3 border-t border-line pt-5">
            {step > 0 && (
              <button type="button" onClick={back} className="btn btn-ghost px-5">
                <ArrowLeftIcon size={16} /> Back
              </button>
            )}
            <button type="submit" className="btn btn-primary flex-1">
              {isLast ? "Generate my plan" : "Continue"} <ArrowRightIcon size={17} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
