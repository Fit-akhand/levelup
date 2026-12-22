// Tests for the coaching rules: how the plan reacts to what the user logged.
import { test } from "node:test";
import assert from "node:assert/strict";
import { library } from "../data/library.ts";
import { generatePlan } from "./engine/generatePlan.ts";
import { alternatives, applySwaps, isAllowed } from "./engine/swap.ts";
import {
  exerciseSeries, isLoaded, newRecords, parseSessions, parseWeights, suggest, upsertWeight,
  type Feel, type SetLog, type TrainingSession,
} from "./training.ts";
import type { PlanInput } from "./types.ts";

const ex = (id: string) => library.find((e) => e.id === id)!;
const NOW = Date.parse("2026-12-22T10:00:00Z");
const DAY = 86_400_000;
const adult = { week: 2, teen: false, now: NOW };

function session(id: string, sets: SetLog[], opts: { feel?: Feel; target?: number; daysAgo?: number; week?: number; unit?: "reps" | "seconds" } = {}): TrainingSession {
  const { feel, target = 10, daysAgo = 2, week = 1, unit = "reps" } = opts;
  return {
    id: `s${daysAgo}`, at: new Date(NOW - daysAgo * DAY).toISOString(), week, day: 1, title: "T",
    exercises: [{ exerciseId: id, unit, target, sets, feel }],
  };
}
const three = (reps: number, kg?: number): SetLog[] => [1, 2, 3].map(() => ({ reps, kg }));
const ten = { reps: 10, unit: "reps" as const };

test("which exercises ask for a weight", () => {
  for (const id of ["goblet-squat", "leg-press", "lat-pulldown", "barbell-row"]) assert.ok(isLoaded(ex(id)), id);
  for (const id of ["push-up", "plank", "pull-up", "assisted-pull-up", "farmer-carry", "treadmill-intervals", "rowing-machine"])
    assert.ok(!isLoaded(ex(id)), id);
});

test("no history: the plan's numbers, no invented weight", () => {
  const s = suggest(ex("goblet-squat"), ten, [], adult);
  assert.equal(s.reps, 10);
  assert.equal(s.kg, undefined);
  assert.equal(s.change, "new");
});

test("weights: easy goes up, right stays, hard goes down", () => {
  const run = (feel: Feel, reps = 10) => suggest(ex("goblet-squat"), ten, [session("goblet-squat", three(reps, 20), { feel })], adult);
  assert.equal(run("easy").kg, 22.5);
  assert.equal(run("right").kg, 20);
  assert.equal(run("hard").kg, 17.5);
  assert.equal(run("easy", 9).kg, 20, "easy but missed reps: do not add weight");
  assert.equal(run("easy", 6).kg, 17.5, "a big miss counts as hard whatever was tapped");
});

test("weights: lighter is always lighter, never zero, at any weight", () => {
  for (const kg of [0.5, 1, 2, 5, 9, 10, 12, 12.5, 40, 100]) {
    const down = suggest(ex("goblet-squat"), ten, [session("goblet-squat", three(10, kg), { feel: "hard" })], adult).kg!;
    assert.ok(down > 0 && down <= kg && (kg <= 1 || down < kg), `${kg} -> ${down}`);
  }
});

test("under 18: needs two easy sessions in a row before adding weight", () => {
  const teen = { ...adult, teen: true };
  const easy = (daysAgo: number) => session("goblet-squat", three(10, 10), { feel: "easy", daysAgo });
  assert.equal(suggest(ex("goblet-squat"), ten, [easy(2)], teen).kg, 10);
  assert.equal(suggest(ex("goblet-squat"), ten, [easy(5), easy(2)], teen).kg, 12.5);
});

test("bodyweight and timed exercises change reps or seconds, within limits", () => {
  const pushUp = (feel: Feel, target: number) => suggest(ex("push-up"), ten, [session("push-up", three(target), { feel, target })], adult).reps;
  assert.equal(pushUp("easy", 10), 12);
  assert.equal(pushUp("hard", 10), 8);
  assert.equal(pushUp("right", 8), 10, "climbs back towards the plan");
  assert.equal(pushUp("right", 14), 14, "keeps what was earned");
  assert.equal(pushUp("easy", 20), 20, "capped");
  assert.equal(pushUp("hard", 5), 5, "floor");
  const plank = suggest(ex("plank"), { reps: 20, unit: "seconds" }, [session("plank", three(20), { feel: "easy", target: 20, unit: "seconds" })], adult);
  assert.equal(plank.reps, 25);
});

test("recovery week is lighter, and does not drag down the week after", () => {
  const log = [session("goblet-squat", three(10, 20), { feel: "easy", week: 3, daysAgo: 9 })];
  assert.equal(suggest(ex("goblet-squat"), ten, log, { ...adult, week: 4 }).kg, 17.5);
  log.push(session("goblet-squat", three(10, 17.5), { feel: "right", week: 4, daysAgo: 2 }));
  assert.equal(suggest(ex("goblet-squat"), ten, log, { ...adult, week: 5 }).kg, 22.5);
});

test("after a long break we restart lighter", () => {
  const s = suggest(ex("goblet-squat"), ten, [session("goblet-squat", three(10, 20), { feel: "easy", daysAgo: 40 })], adult);
  assert.equal(s.kg, 17.5);
});

test("stretches never change", () => {
  const s = suggest(ex("cat-cow"), { reps: 30, unit: "seconds" }, [session("cat-cow", three(30), { feel: "easy", target: 30, unit: "seconds" })], adult);
  assert.equal(s.reps, 30);
});

test("records: only when beaten, never for a first try, no weight records under 18", () => {
  const first = session("goblet-squat", three(10, 20), { daysAgo: 5 });
  const better = session("goblet-squat", three(10, 22.5), { daysAgo: 1 });
  assert.equal(newRecords([], first, false).length, 0);
  assert.equal(newRecords([better], first, false).length, 0);
  assert.deepEqual(newRecords([first], better, false).map((r) => [r.value, r.previous]), [[22.5, 20]]);
  assert.equal(newRecords([first], better, true).length, 0);
});

test("series are in date order and use the best set", () => {
  const s = exerciseSeries([session("goblet-squat", [{ reps: 10, kg: 15 }, { reps: 8, kg: 20 }], { daysAgo: 1 }), session("goblet-squat", three(10, 12), { daysAgo: 6 })], "goblet-squat");
  assert.equal(s.measure, "kg");
  assert.deepEqual(s.points.map((p) => p.value), [12, 20]);
});

test("saved data: junk is ignored and one bad workout does not lose the rest", () => {
  const good = session("push-up", three(10));
  assert.deepEqual(parseSessions(null), []);
  assert.deepEqual(parseSessions("{oops"), []);
  assert.equal(parseSessions(JSON.stringify([good, { id: 1 }, null, { ...good, exercises: [{}] }])).length, 1);
  assert.equal(parseWeights(JSON.stringify([{ date: "2026-12-01", kg: 60 }, { date: "x", kg: 60 }, { date: "2026-12-02", kg: 9999 }])).length, 1);
  assert.deepEqual(upsertWeight([{ date: "2026-12-02", kg: 60 }], { date: "2026-12-02", kg: 61 }), [{ date: "2026-12-02", kg: 61 }]);
});

test("swaps: every alternative obeys level, place and under-18 rules, and is not already in the day", () => {
  for (const goal of ["muscle_gain", "fat_loss", "flexibility"] as const)
    for (const level of ["beginner", "intermediate"] as const)
      for (const place of ["gym", "home", "yoga"] as const)
        for (const age of [16, 25]) {
          const input: PlanInput = { goal, level, place, age, daysPerWeek: 3, week: 1 };
          const plan = generatePlan(input, library);
          for (const day of plan.days) {
            const ids = day.exercises.map((x) => x.exerciseId);
            for (const id of ids)
              for (const alt of alternatives(ex(id), input, ids, library)) {
                assert.ok(isAllowed(alt, input) && !ids.includes(alt.id) && alt.pattern === ex(id).pattern);
                const swapped = applySwaps(plan, { [id]: alt.id }, input, library);
                for (const d of swapped.days) {
                  const after = d.exercises.map((x) => x.exerciseId);
                  assert.equal(new Set(after).size, after.length, "no duplicates after a swap");
                }
              }
          }
        }
});

test("swaps: a saved swap that breaks the rules is ignored", () => {
  const input: PlanInput = { goal: "muscle_gain", level: "beginner", place: "gym", age: 16, daysPerWeek: 3, week: 1 };
  const plan = generatePlan(input, library);
  const id = plan.days[0].exercises[0].exerciseId;
  assert.deepEqual(applySwaps(plan, { [id]: "barbell-back-squat" }, input, library), plan);
  assert.deepEqual(applySwaps(plan, { [id]: "does-not-exist" }, input, library), plan);
});
