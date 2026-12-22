// One place that turns a saved profile into this week's plan, shared by the plan page and the
// workout player so they can never disagree about what "Day 2" contains. Three layers:
//   1. the engine's plan        (same profile + same week = same plan)
//   2. the user's own swaps     (exercises they replaced)
//   3. targets from their log   (weight and reps based on last time)
import { useMemo } from "react";
import { generatePlan } from "./engine/generatePlan";
import { isTeen } from "./engine/rules";
import { applySwaps } from "./engine/swap";
import { library } from "@/data/library";
import { weekSince } from "./storage";
import { suggest } from "./training";
import { useSessions, useSwaps } from "./trainingStore";
import type { PlanInput, UserProfile, WeeklyPlan } from "./types";

const byId = new Map(library.map((e) => [e.id, e]));

export function usePlan(profile: UserProfile): WeeklyPlan {
  const week = useMemo(() => weekSince(profile.startedAt), [profile.startedAt]);
  const swaps = useSwaps();
  const sessions = useSessions();

  const swapped = useMemo(() => {
    const input: PlanInput = {
      goal: profile.goal,
      level: profile.level,
      place: profile.place,
      daysPerWeek: profile.daysPerWeek,
      age: profile.age,
      week,
    };
    return applySwaps(generatePlan(input, library), swaps ?? {}, input, library);
  }, [profile, week, swaps]);

  return useMemo(() => {
    const opts = { week, teen: isTeen(profile.age) };
    return {
      ...swapped,
      days: swapped.days.map((day) => ({
        ...day,
        exercises: day.exercises.map((x) => {
          const e = byId.get(x.exerciseId);
          if (!e) return x;
          const s = suggest(e, x, sessions ?? [], opts);
          return { ...x, reps: s.reps, kg: s.kg, change: s.change, coachNote: s.note };
        }),
      })),
    };
  }, [swapped, sessions, week, profile.age]);
}
