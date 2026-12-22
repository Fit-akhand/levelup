// "I can't do this one": find fair replacements, and apply the user's choices to the plan.
import type { Exercise, PlanInput, WeeklyPlan } from "../types.ts";
import { planExercise } from "./generatePlan.ts";
import { isTeen, isTeenSafe } from "./rules.ts";

// planned exercise id -> the id the user wants instead
export type Swaps = Record<string, string>;

type Who = Pick<PlanInput, "goal" | "level" | "place" | "age">;

// The same limits the plan engine uses: level, place and under-18 safety.
export function isAllowed(e: Exercise, who: Who): boolean {
  if (who.level === "beginner" && e.level !== "beginner") return false;
  if (isTeen(who.age) && !isTeenSafe(e)) return false;
  return e.places.includes(who.place) || (e.pattern === "mobility" && who.goal === "flexibility");
}

// Same movement pattern (so the day stays balanced), closest match first.
export function alternatives(e: Exercise, who: Who, dayIds: string[], library: Exercise[], limit = 6): Exercise[] {
  const score = (c: Exercise) =>
    (c.role === e.role ? 3 : 0) + c.muscles.filter((m) => e.muscles.includes(m)).length + (c.goals.includes(who.goal) ? 1 : 0);
  return library
    .filter((c) => c.id !== e.id && c.pattern === e.pattern && !dayIds.includes(c.id) && isAllowed(c, who))
    .sort((a, b) => score(b) - score(a))
    .slice(0, limit);
}

export function applySwaps(plan: WeeklyPlan, swaps: Swaps, input: PlanInput, library: Exercise[]): WeeklyPlan {
  if (Object.keys(swaps).length === 0) return plan;
  const byId = new Map(library.map((e) => [e.id, e]));
  return {
    ...plan,
    days: plan.days.map((day) => {
      const ids = new Set(day.exercises.map((x) => x.exerciseId));
      return {
        ...day,
        exercises: day.exercises.map((x) => {
          const to = byId.get(swaps[x.exerciseId] ?? "");
          // Re-check the rules every time: saved swaps may be older than the current profile.
          if (!to || ids.has(to.id) || !isAllowed(to, input)) return x;
          ids.add(to.id);
          return { ...planExercise(input, to), swappedFrom: x.exerciseId };
        }),
      };
    }),
  };
}
