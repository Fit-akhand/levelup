// The training log and the rules that make the plan ADAPT to it.
// Pure functions only (no browser, no React), so every rule below can be tested.
//
//   what you lifted + how it felt  ──suggest()──▶  what to do next time
import type { Exercise, PlannedExercise } from "./types.ts";
import { isRecoveryWeek } from "./engine/rules.ts";

export type Feel = "easy" | "right" | "hard";

export interface SetLog {
  reps: number; // a rep count, or seconds for timed exercises
  kg?: number; // only for exercises that use weights, and only if the user entered it
}

export interface ExerciseLog {
  exerciseId: string;
  unit: "reps" | "seconds";
  target: number; // what we asked for, so we can tell a miss from a hit
  sets: SetLog[];
  feel?: Feel;
}

export interface TrainingSession {
  id: string;
  at: string; // ISO date-time
  week: number;
  day: number;
  title: string;
  exercises: ExerciseLog[];
}

// ───────────── What kind of exercise is it? ─────────────

const LOAD = /dumbbell|barbell|kettlebell|EZ bar|machine|cable/;

// Does it make sense to ask "how many kg?" (An assisted machine is the opposite: more kg = easier.)
export function isLoaded(e: Exercise): boolean {
  if (e.timed || e.pattern === "cardio" || e.pattern === "mobility" || e.pattern === "breathing") return false;
  return e.equipment.some((q) => LOAD.test(q) && !q.includes("assisted"));
}

// Stretches and breathing do not get harder over time, so we do not ask how they felt.
export function adapts(e: Exercise): boolean {
  return e.pattern !== "mobility" && e.pattern !== "breathing";
}

// ───────────── The coaching rules ─────────────
// DRAFT NUMBERS: a certified trainer should review these before public launch.

export const MISS_RATIO = 0.8; // averaging under 80% of the target counts as "too hard"
export const STALE_DAYS = 21; // after a long break, restart a little lighter
export const LIGHTER = 0.9; // "lighter" means 10% less
export const MAX_KG = 500;
const REP_STEP = 2;
const SEC_STEP = 5;
const MAX_REPS = 20;
const MAX_SECONDS = 60;
const MIN_REPS = 5;
const MIN_SECONDS = 10;

export interface Suggestion {
  reps: number;
  kg?: number;
  change: "new" | "up" | "same" | "down";
  note: string; // plain-language reason, shown to the user
}

const kgStep = (kg: number) => (kg < 10 ? 1 : 2.5);
const round1 = (n: number) => Math.round(n * 10) / 10;
const heavier = (kg: number) => Math.min(MAX_KG, round1(kg + kgStep(kg)));
function lighter(kg: number): number {
  const step = kgStep(kg);
  const down = Math.round((kg * LIGHTER) / step) * step;
  return round1(Math.max(Math.min(step, kg), down < kg ? down : kg - step));
}

// The weight the user really worked at: the heaviest set that was close to the target.
function workingKg(log: ExerciseLog): number | undefined {
  const withKg = log.sets.filter((s) => s.kg !== undefined);
  const solid = withKg.filter((s) => s.reps >= log.target * MISS_RATIO);
  const pool = solid.length > 0 ? solid : withKg;
  return pool.length > 0 ? Math.max(...pool.map((s) => s.kg!)) : undefined;
}

// Combine the numbers with the feeling. Missing the target by a lot is "hard" even if not tapped.
function verdict(log: ExerciseLog): Feel {
  const avg = log.sets.reduce((sum, s) => sum + s.reps, 0) / log.sets.length;
  if (log.feel === "hard" || avg < log.target * MISS_RATIO) return "hard";
  const hitAll = log.sets.every((s) => s.reps >= log.target);
  return log.feel === "easy" && hitAll ? "easy" : "right";
}

interface PastLog {
  session: TrainingSession;
  log: ExerciseLog;
}

// This exercise's past results, newest first.
function pastLogs(sessions: TrainingSession[], exerciseId: string, unit: string): PastLog[] {
  return sessions
    .flatMap((session) => session.exercises.map((log) => ({ session, log })))
    .filter(({ log }) => log.exerciseId === exerciseId && log.unit === unit && log.sets.length > 0)
    .sort((a, b) => b.session.at.localeCompare(a.session.at));
}

export function suggest(
  e: Exercise,
  planned: Pick<PlannedExercise, "reps" | "unit">,
  sessions: TrainingSession[],
  opts: { week: number; teen: boolean; now?: number },
): Suggestion {
  const loaded = isLoaded(e);
  const all = adapts(e) ? pastLogs(sessions, e.id, planned.unit) : [];
  // Recovery weeks are light on purpose, so they must not drag the next block down.
  const hardWeeks = all.filter((p) => !isRecoveryWeek(p.session.week));
  const past = hardWeeks.length > 0 ? hardWeeks : all;

  if (past.length === 0) {
    return {
      reps: planned.reps,
      change: "new",
      note: loaded ? "First time: choose a weight you could lift 3 more times than we ask." : "",
    };
  }

  const last = past[0].log;
  const feel = verdict(last);
  const kg = loaded ? workingKg(last) : undefined;
  const ageDays = ((opts.now ?? Date.now()) - new Date(past[0].session.at).getTime()) / 86_400_000;

  if (isRecoveryWeek(opts.week)) {
    return { reps: planned.reps, kg: kg && lighter(kg), change: "down", note: "Recovery week: lighter on purpose." };
  }
  if (ageDays > STALE_DAYS) {
    return { reps: planned.reps, kg: kg && lighter(kg), change: "down", note: "Welcome back: starting a little lighter after your break." };
  }

  // Weighted exercises: the plan sets the reps, and we adjust the weight.
  if (loaded) {
    if (kg === undefined) {
      const note =
        feel === "easy" ? "Last time was easy: use a little more weight."
        : feel === "hard" ? "Last time was tough: use a little less weight."
        : "Use the same weight as last time.";
      return { reps: planned.reps, change: "same", note };
    }
    if (feel === "hard") {
      return { reps: planned.reps, kg: lighter(kg), change: "down", note: "Last time was tough, so we lowered the weight. Good form first." };
    }
    if (feel === "easy") {
      // Under 18: two easy sessions in a row before adding weight, so technique comes first.
      const previousEasy = past.length > 1 && verdict(past[1].log) === "easy";
      if (opts.teen && !previousEasy) {
        return { reps: planned.reps, kg, change: "same", note: "Felt easy! One more session like that and we add weight." };
      }
      return { reps: planned.reps, kg: heavier(kg), change: "up", note: "Last time was easy, so we added a little weight." };
    }
    return { reps: planned.reps, kg, change: "same", note: "Same weight as last time." };
  }

  // Bodyweight and timed exercises: we adjust the reps or seconds.
  const timed = planned.unit === "seconds";
  const step = timed ? SEC_STEP : REP_STEP;
  const cap = Math.max(timed ? MAX_SECONDS : MAX_REPS, planned.reps);
  const floor = Math.min(timed ? MIN_SECONDS : MIN_REPS, planned.reps);
  if (feel === "hard") {
    return { reps: Math.max(floor, last.target - step), change: "down", note: "Last time was tough, so we made it shorter. Good form first." };
  }
  if (feel === "easy") {
    const next = Math.min(cap, Math.max(planned.reps, last.target) + step);
    return next > last.target
      ? { reps: next, change: "up", note: "Last time was easy, so we added a little more." }
      : { reps: next, change: "same", note: "You have mastered this one. Try Swap for a new challenge." };
  }
  // "Just right": climb back gently if we had reduced it, otherwise hold.
  const next = last.target < planned.reps ? Math.min(planned.reps, last.target + step) : last.target;
  return next > last.target
    ? { reps: next, change: "up", note: "Going well: a small step up." }
    : { reps: next, change: "same", note: "Same as last time." };
}

// ───────────── Progress over time ─────────────

export type Measure = "kg" | "reps" | "seconds";
export interface Point {
  at: string;
  value: number;
}

// The best result per session for one exercise: heaviest weight if weights were logged, else most reps/seconds.
export function exerciseSeries(sessions: TrainingSession[], exerciseId: string): { measure: Measure; points: Point[] } {
  const rows = sessions
    .flatMap((s) => s.exercises.filter((x) => x.exerciseId === exerciseId && x.sets.length > 0).map((log) => ({ at: s.at, log })))
    .sort((a, b) => a.at.localeCompare(b.at));
  const usesKg = rows.some((r) => r.log.sets.some((s) => s.kg !== undefined));
  if (usesKg) {
    const points = rows.flatMap((r) => {
      const kgs = r.log.sets.flatMap((s) => (s.kg === undefined ? [] : [s.kg]));
      return kgs.length > 0 ? [{ at: r.at, value: Math.max(...kgs) }] : [];
    });
    return { measure: "kg", points };
  }
  return {
    measure: rows[0]?.log.unit ?? "reps",
    points: rows.map((r) => ({ at: r.at, value: Math.max(...r.log.sets.map((s) => s.reps)) })),
  };
}

export interface PersonalRecord {
  exerciseId: string;
  measure: Measure;
  value: number;
  previous: number;
}

// Records broken in `session`, compared with everything before it. A first attempt is not a "record".
// Under 18 we do not celebrate heavier weights, so nobody is pushed to test their maximum.
export function newRecords(before: TrainingSession[], session: TrainingSession, teen: boolean): PersonalRecord[] {
  return session.exercises.flatMap((x) => {
    const now = exerciseSeries([session], x.exerciseId);
    const old = exerciseSeries(before, x.exerciseId);
    if (now.points.length === 0 || old.points.length === 0 || now.measure !== old.measure) return [];
    if (teen && now.measure === "kg") return [];
    const value = now.points[0].value;
    const previous = Math.max(...old.points.map((p) => p.value));
    return value > previous ? [{ exerciseId: x.exerciseId, measure: now.measure, value, previous }] : [];
  });
}

export function fmtMeasure(value: number, measure: Measure): string {
  return measure === "kg" ? `${value} kg` : measure === "seconds" ? `${value}s` : `${value} reps`;
}

// ───────────── Checking saved data (localStorage can be old or hand-edited) ─────────────

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;
const isDate = (v: unknown): v is string => typeof v === "string" && !Number.isNaN(Date.parse(v));

function validSet(s: SetLog): boolean {
  return !!s && isNum(s.reps) && (s.kg === undefined || (isNum(s.kg) && s.kg <= MAX_KG));
}

function validSession(s: TrainingSession): boolean {
  return (
    !!s && typeof s.id === "string" && isDate(s.at) && isNum(s.week) && isNum(s.day) && typeof s.title === "string" &&
    Array.isArray(s.exercises) &&
    s.exercises.every(
      (x) =>
        !!x && typeof x.exerciseId === "string" && (x.unit === "reps" || x.unit === "seconds") && isNum(x.target) &&
        (x.feel === undefined || x.feel === "easy" || x.feel === "right" || x.feel === "hard") &&
        Array.isArray(x.sets) && x.sets.every(validSet),
    )
  );
}

// Keep the good entries: one damaged workout should not wipe out the whole history.
export function parseSessions(raw: string | null): TrainingSession[] {
  try {
    const data: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(data) ? (data as TrainingSession[]).filter(validSession) : [];
  } catch {
    return [];
  }
}

export interface WeightEntry {
  date: string; // YYYY-MM-DD
  kg: number;
  at?: number; // when it was entered (older entries lack it)
}
export const MIN_BODY_KG = 25;
export const MAX_BODY_KG = 300;
export const validBodyKg = (kg: number) => Number.isFinite(kg) && kg >= MIN_BODY_KG && kg <= MAX_BODY_KG;

export function parseWeights(raw: string | null): WeightEntry[] {
  try {
    const data: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(data)) return [];
    return (data as WeightEntry[]).filter((w) => !!w && isDate(w.date) && validBodyKg(w.kg) && (w.at === undefined || isNum(w.at)));
  } catch {
    return [];
  }
}

// One entry per day: logging twice replaces that day's number.
export function upsertWeight(list: WeightEntry[], entry: WeightEntry): WeightEntry[] {
  return [...list.filter((w) => w.date !== entry.date), entry].sort((a, b) => a.date.localeCompare(b.date));
}
