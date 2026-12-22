// Checks saved data before the app or the server uses it. It can be old, damaged or hand-edited.
// (Workouts and body weights are checked in training.ts.)
import type { Swaps } from "./engine/swap.ts";
import type { SessionLog } from "./gamification.ts";
import type { Allergen, Budget, DietPref, Goal, Level, Place, UserProfile } from "./types.ts";

const GOALS: Goal[] = ["fat_loss", "muscle_gain", "stay_fit", "flexibility"];
const LEVELS: Level[] = ["beginner", "intermediate"];
const PLACES: Place[] = ["gym", "home", "yoga"];
const DIETS: DietPref[] = ["veg", "egg", "nonveg"];
const BUDGETS: Budget[] = ["low", "medium", "high"];
const ALLERGENS: Allergen[] = ["peanuts", "dairy", "gluten"];

export function parseProfile(raw: string | null): UserProfile | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Partial<UserProfile>;
    const ok =
      typeof p.age === "number" && p.age >= 15 && p.age <= 80 &&
      (p.sex === "male" || p.sex === "female" || p.sex === "other") &&
      typeof p.heightCm === "number" &&
      typeof p.weightKg === "number" &&
      GOALS.includes(p.goal as Goal) &&
      LEVELS.includes(p.level as Level) &&
      PLACES.includes(p.place as Place) &&
      typeof p.daysPerWeek === "number" &&
      typeof p.startedAt === "string" &&
      // Food preferences are optional (older profiles lack them) but must be valid if present.
      (p.diet === undefined || DIETS.includes(p.diet)) &&
      (p.budget === undefined || BUDGETS.includes(p.budget)) &&
      (p.avoid === undefined || (Array.isArray(p.avoid) && p.avoid.every((a) => ALLERGENS.includes(a))));
    return ok ? (p as UserProfile) : null;
  } catch {
    return null;
  }
}

export function parseProgress(raw: string | null): SessionLog[] | null {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as unknown;
    if (!Array.isArray(data)) return null;
    const valid = data.every(
      (l) =>
        l && typeof l.week === "number" && typeof l.day === "number" && typeof l.title === "string" &&
        typeof l.completedAt === "string" && typeof l.xp === "number" && typeof l.sets === "number",
    );
    return valid ? (data as SessionLog[]) : null;
  } catch {
    return null;
  }
}

export function parseSwaps(raw: string | null): Swaps {
  try {
    const v: unknown = JSON.parse(raw ?? "{}");
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter(([, to]) => typeof to === "string"));
  } catch {
    return {};
  }
}
