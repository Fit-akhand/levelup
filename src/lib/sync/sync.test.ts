import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_DATA, asNewcomer, cleanData, mergeData, type SyncData } from "./merge.ts";
import type { UserProfile } from "../types.ts";

const T = Date.parse("2026-12-01T10:00:00Z");
const HOUR = 3_600_000;
const iso = (h: number) => new Date(T + h * HOUR).toISOString();
const profile = (weightKg: number): UserProfile => ({
  age: 25, sex: "other", heightCm: 170, weightKg, goal: "stay_fit", level: "beginner", place: "home", daysPerWeek: 3,
  startedAt: iso(0),
});
const session = (id: string, h: number) => ({ id, at: iso(h), week: 1, day: 1, title: "A", exercises: [] });
const xp = (day: number, h: number) => ({ week: 1, day, title: "A", completedAt: iso(h), xp: 50, sets: 9 });
const make = (d: Partial<SyncData>): SyncData => ({ ...EMPTY_DATA, ...d });

const phone = make({
  profile: profile(70), profileAt: T + 5 * HOUR, sessions: [session("a", 1), session("b", 2)], progress: [xp(1, 1), xp(2, 2)],
  weights: [{ date: "2026-12-01", kg: 70, at: T + HOUR }], swaps: { x: "y" }, swapsAt: T,
});
const tablet = make({
  profile: profile(69), profileAt: T + 6 * HOUR, sessions: [session("b", 2), session("c", 3)], progress: [xp(2, 3), xp(3, 3)],
  weights: [{ date: "2026-12-01", kg: 69, at: T + 2 * HOUR }, { date: "2026-12-02", kg: 68 }],
});

test("workouts from both devices are kept, once each", () => {
  const m = mergeData(phone, tablet);
  assert.deepEqual(m.sessions.map((s) => s.id), ["a", "b", "c"]);
  assert.deepEqual(m.progress.map((l) => l.day), [1, 2, 3]); // day 2 earns XP once
  assert.equal(m.progress[1].completedAt, iso(2));
});

test("the newest profile, weight and swaps win", () => {
  const m = mergeData(phone, tablet);
  assert.equal(m.profile?.weightKg, 69);
  assert.deepEqual(m.weights.map((w) => w.kg), [69, 68]);
  assert.deepEqual(m.swaps, { x: "y" });
});

test("order does not matter and repeating changes nothing", () => {
  const m = mergeData(phone, tablet);
  assert.deepEqual(mergeData(tablet, phone), m);
  assert.deepEqual(mergeData(m, phone), m);
  assert.deepEqual(mergeData(m, m), m);
  const third = make({ sessions: [session("d", 4)], historyResetAt: T + 1.5 * HOUR });
  assert.deepEqual(mergeData(mergeData(phone, tablet), third), mergeData(phone, mergeData(third, tablet)));
});

test("cleared history and a rebuilt plan do not come back from the other device", () => {
  const cleared = make({ historyResetAt: T + 4 * HOUR, planResetAt: T + 4 * HOUR, profile: null, profileAt: T + 7 * HOUR });
  const m = mergeData(cleared, phone);
  assert.deepEqual([m.sessions, m.progress, m.weights, m.profile], [[], [], [], null]);
  assert.equal(mergeData(m, make({ sessions: [session("new", 5)] })).sessions.length, 1);
});

test("a new phone cannot overwrite or reset the account, but its workouts are added", () => {
  const fresh = asNewcomer(make({
    profile: profile(99), profileAt: T + 100 * HOUR, planResetAt: T + 99 * HOUR, historyResetAt: T + 99 * HOUR,
    sessions: [session("z", 100)],
  }));
  const m = mergeData(phone, fresh);
  assert.equal(m.profile?.weightKg, 70);
  assert.deepEqual(m.sessions.map((s) => s.id), ["a", "b", "z"]);
  assert.equal(mergeData(EMPTY_DATA, fresh).profile?.weightKg, 99); // an empty account takes the phone's plan
});

test("unknown data is checked: junk removed, extra fields dropped, future times capped", () => {
  assert.equal(cleanData("x", T), null);
  assert.equal(cleanData([], T), null);
  const c = cleanData({
    profile: { ...profile(70), admin: true }, profileAt: T * 5, sessions: [session("a", 1), { id: 3 }], progress: "no",
    weights: [{ date: "2026-12-01", kg: 9999 }, { date: "2026-12-02", kg: 70, at: T * 5 }], swaps: [1],
  }, T);
  assert.ok(c);
  assert.equal(c.profileAt, T);
  assert.ok(c.profile && !("admin" in c.profile));
  assert.equal(c.sessions.length, 1);
  assert.deepEqual([c.progress, c.swaps], [[], {}]);
  assert.deepEqual(c.weights, [{ date: "2026-12-02", kg: 70, at: T }]);
});
