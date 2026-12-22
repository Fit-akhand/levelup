// Combines two copies of someone's progress (phone and account) into one. Pure functions, used by the
// server and the app. The order of the two copies does not matter, and merging twice changes nothing,
// so a repeated or late upload can never do harm.
import { parseProfile, parseProgress, parseSwaps } from "../savedData.ts";
import { parseSessions, parseWeights, type TrainingSession, type WeightEntry } from "../training.ts";
import type { Swaps } from "../engine/swap.ts";
import type { SessionLog } from "../gamification.ts";
import type { UserProfile } from "../types.ts";
import type { SyncStamps } from "./meta.ts";

export interface SyncData extends SyncStamps {
  profile: UserProfile | null;
  swaps: Swaps;
  progress: SessionLog[]; // XP
  sessions: TrainingSession[];
  weights: WeightEntry[];
}

export const EMPTY_DATA: SyncData = {
  profileAt: 0, swapsAt: 0, planResetAt: 0, historyResetAt: 0,
  profile: null, swaps: {}, progress: [], sessions: [], weights: [],
};

export const ADULT_AGE = 18;

// Turns unknown JSON into valid data, or null. Only known profile fields are kept.
// `now` caps the times: a phone with a wrong clock must not win against everyone until 2040.
export function cleanData(input: unknown, now: number): SyncData | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const d = input as Record<string, unknown>;
  const time = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.min(v, now) : 0);
  const json = (v: unknown) => (v === undefined || v === null ? null : JSON.stringify(v));
  const p = parseProfile(json(d.profile));
  return {
    profileAt: time(d.profileAt),
    swapsAt: time(d.swapsAt),
    planResetAt: time(d.planResetAt),
    historyResetAt: time(d.historyResetAt),
    profile: p && {
      age: p.age, sex: p.sex, heightCm: p.heightCm, weightKg: p.weightKg, goal: p.goal, level: p.level,
      place: p.place, daysPerWeek: p.daysPerWeek, startedAt: p.startedAt, diet: p.diet, budget: p.budget, avoid: p.avoid,
    },
    swaps: parseSwaps(json(d.swaps)),
    progress: parseProgress(json(d.progress)) ?? [],
    sessions: parseSessions(json(d.sessions)),
    weights: parseWeights(json(d.weights)).map((w) => (w.at === undefined ? w : { ...w, at: Math.min(w.at, now) })),
  };
}

// The newer value wins. On a tie, prefer one that exists, then pick the same one whichever side it is on.
function newer<T>(a: T, aAt: number, b: T, bAt: number, empty: (v: T) => boolean): T {
  if (aAt !== bAt) return aAt > bAt ? a : b;
  if (empty(a) !== empty(b)) return empty(a) ? b : a;
  return (JSON.stringify(a) ?? "") >= (JSON.stringify(b) ?? "") ? a : b;
}

// One entry per key; `better` decides between two entries with the same key.
function union<T>(list: T[], key: (x: T) => string, better: (x: T, y: T) => T): T[] {
  const byKey = new Map<string, T>();
  for (const x of list) {
    const old = byKey.get(key(x));
    byKey.set(key(x), old === undefined ? x : better(old, x));
  }
  return [...byKey.values()];
}

const steady = <T>(x: T, y: T): T => (JSON.stringify(x) >= JSON.stringify(y) ? x : y);
const weightTime = (w: WeightEntry) => w.at ?? Date.parse(w.date);

export function mergeData(a: SyncData, b: SyncData): SyncData {
  const planResetAt = Math.max(a.planResetAt, b.planResetAt);
  const historyResetAt = Math.max(a.historyResetAt, b.historyResetAt);
  return {
    profileAt: Math.max(a.profileAt, b.profileAt),
    swapsAt: Math.max(a.swapsAt, b.swapsAt),
    planResetAt,
    historyResetAt,
    profile: newer(a.profile, a.profileAt, b.profile, b.profileAt, (p) => p === null),
    swaps: newer(a.swaps, a.swapsAt, b.swaps, b.swapsAt, (s) => Object.keys(s).length === 0),
    // XP counts once per plan day per week, even if both devices recorded that day: the first one stays.
    progress: union(
      [...a.progress, ...b.progress].filter((l) => Date.parse(l.completedAt) > planResetAt),
      (l) => `${l.week}-${l.day}`,
      (x, y) => (x.completedAt === y.completedAt ? steady(x, y) : x.completedAt < y.completedAt ? x : y),
    ).sort((x, y) => x.completedAt.localeCompare(y.completedAt)),
    sessions: union(
      [...a.sessions, ...b.sessions].filter((s) => Date.parse(s.at) > historyResetAt),
      (s) => s.id,
      steady,
    ).sort((x, y) => x.at.localeCompare(y.at) || x.id.localeCompare(y.id)),
    weights: union(
      [...a.weights, ...b.weights].filter((w) => weightTime(w) > historyResetAt),
      (w) => w.date,
      (x, y) => (weightTime(x) === weightTime(y) ? steady(x, y) : weightTime(x) > weightTime(y) ? x : y),
    ).sort((x, y) => x.date.localeCompare(y.date)),
  };
}

// Plans made before accounts existed have no "last changed" time (0). The account gives them one when it
// first stores them. Otherwise the next new phone, which also sends 0, would tie and might replace them.
export function settle(d: SyncData, now: number): SyncData {
  return {
    ...d,
    profileAt: d.profile && d.profileAt === 0 ? now : d.profileAt,
    swapsAt: Object.keys(d.swaps).length > 0 && d.swapsAt === 0 ? now : d.swapsAt,
  };
}

// What a device sends the first time it meets an account: its workouts, but its plan counts as the oldest,
// so setting up a new phone can never overwrite or reset the plan already in the account.
export function asNewcomer(d: SyncData): SyncData {
  return { ...d, profileAt: 0, swapsAt: 0, planResetAt: 0, historyResetAt: 0 };
}
