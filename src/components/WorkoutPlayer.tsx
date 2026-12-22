"use client";
// The workout player: a small state machine that walks through a day's exercises, set by set.
//
//   intro ──start──▶ work ──set done──▶ rest ──timer ends / skip──▶ work ... ──last set──▶ done
//
// "phase" says which screen we are on; exIdx + setNo say which set we are on. Every finished set is
// written into "logs" (reps and weight), and saved as a draft so a closed tab loses nothing.
// After the last set of an exercise we ask how it felt: that answer changes the next workout.

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import ExerciseDemo from "./ExerciseDemo";
import XpBar from "./XpBar";
import { CheckIcon, FlameIcon, PlayIcon, TrophyIcon, XIcon } from "./Icons";
import { library } from "@/data/library";
import { demoFor } from "@/lib/demo/exerciseDemos";
import { levelInfo } from "@/lib/gamification";
import { recordSession, type SessionResult } from "@/lib/progress";
import { isTeen } from "@/lib/engine/rules";
import { alertUser, setMuted, unlockSound, useMuted } from "@/lib/sound";
import { MAX_KG, adapts, fmtMeasure, isLoaded, newRecords, type Feel, type PersonalRecord, type SetLog, type TrainingSession } from "@/lib/training";
import { addSession, clearDraft, readDraft, readSessions, saveDraft } from "@/lib/trainingStore";
import { useWakeLock } from "@/lib/useWakeLock";
import SwapExercise from "./SwapExercise";
import { useProfile } from "@/lib/storage";
import { useCountdown } from "@/lib/useCountdown";
import { usePlan } from "@/lib/usePlan";
import type { Exercise, PlanDay, PlannedExercise, UserProfile } from "@/lib/types";

const exerciseById = new Map(library.map((e) => [e.id, e]));

type Phase = "intro" | "work" | "rest" | "feel" | "done";

// 75 -> "1:15", 45 -> "45"
function fmt(seconds: number): string {
  if (seconds < 60) return String(seconds);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function target(p: PlannedExercise): string {
  const amount = p.unit === "seconds" ? `${p.reps} seconds` : `${p.reps} reps`;
  return p.kg ? `${amount} · ${p.kg} kg` : amount;
}

// ───────────────────────── Entry: load profile and find the day ─────────────────────────

export default function WorkoutPlayer() {
  const params = useParams<{ day: string }>();
  const profile = useProfile();

  if (profile === undefined) {
    return <div className="p-8 text-center text-muted">Loading…</div>;
  }
  if (profile === null) {
    return (
      <Centered title="No plan yet" text="Create your plan first, then start a workout.">
        <Link href="/onboarding" className="btn btn-primary px-10">
          Get started
        </Link>
      </Centered>
    );
  }
  return <WithProfile profile={profile} dayParam={params.day} />;
}

function WithProfile({ profile, dayParam }: { profile: UserProfile; dayParam: string }) {
  const plan = usePlan(profile);
  const day = plan.days.find((d) => d.day === Number(dayParam));

  if (!day) {
    return (
      <Centered title="Workout not found" text="That day is not part of your plan.">
        <Link href="/plan" className="btn btn-primary px-10">
          Back to my plan
        </Link>
      </Centered>
    );
  }
  // key= makes React start a brand-new session if the day or week changes.
  return <Session key={`${plan.week}-${day.day}`} day={day} week={plan.week} profile={profile} />;
}

function Centered({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
      <p className="max-w-sm text-muted">{text}</p>
      {children}
    </main>
  );
}

// ───────────────────────── The session itself ─────────────────────────

interface Outcome {
  result: SessionResult;
  records: PersonalRecord[];
  trained: string[]; // exercise ids done in this session
  logSaved: boolean;
}

function Session({ day, week, profile }: { day: PlanDay; week: number; profile: UserProfile }) {
  const router = useRouter();
  const exercises = useMemo(
    () => day.exercises.flatMap((planned) => {
      const ex = exerciseById.get(planned.exerciseId);
      return ex ? [{ planned, ex }] : [];
    }),
    [day],
  );
  const ids = exercises.map((x) => x.ex.id);
  const totalSets = exercises.reduce((n, x) => n + x.planned.sets, 0);

  const [draft] = useState(() => readDraft(week, day.day, ids)); // an unfinished workout from earlier
  const [phase, setPhase] = useState<Phase>("intro");
  const [exIdx, setExIdx] = useState(0);
  const [setNo, setSetNo] = useState(1);
  const [logs, setLogs] = useState<SetLog[][]>(() => exercises.map(() => []));
  const [feels, setFeels] = useState<(Feel | null)[]>(() => exercises.map(() => null));
  const [askFeel, setAskFeel] = useState<number | null>(null); // which finished exercise to ask about
  const [restTotal, setRestTotal] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const rest = useCountdown(() => {
    alertUser();
    setPhase("work");
  });
  useWakeLock(phase === "work" || phase === "rest" || phase === "feel");

  const doneCount = logs.reduce((n, l) => n + l.length, 0);
  const current = exercises[exIdx];

  function begin(from: typeof draft) {
    unlockSound();
    if (from) {
      setExIdx(from.exIdx);
      setSetNo(from.setNo);
      setLogs(from.logs);
      setFeels(from.feels);
    }
    setPhase("work");
  }

  function keepDraft(d: { exIdx: number; setNo: number; logs: SetLog[][]; feels: (Feel | null)[] }) {
    saveDraft({ at: Date.now(), week, day: day.day, ids, ...d });
  }

  function finish(finalLogs: SetLog[][], finalFeels: (Feel | null)[]) {
    rest.stop();
    // The only place we write the workout: once, when it ends.
    const session: TrainingSession = {
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      week,
      day: day.day,
      title: day.title,
      exercises: exercises.flatMap(({ ex, planned }, i) =>
        finalLogs[i].length === 0
          ? []
          : [{ exerciseId: ex.id, unit: planned.unit, target: planned.reps, sets: finalLogs[i], feel: finalFeels[i] ?? undefined }],
      ),
    };
    const records = newRecords(readSessions(), session, isTeen(profile.age));
    // Every workout goes in the history, even a short or repeated one. XP has its own rules.
    const logSaved = session.exercises.length === 0 || addSession(session);
    const result = recordSession({
      week,
      day: day.day,
      title: day.title,
      setsDone: finalLogs.reduce((n, l) => n + l.length, 0),
      totalSets,
    });
    if (logSaved) clearDraft();
    setOutcome({ result, records, trained: session.exercises.map((x) => x.exerciseId), logSaved });
    setPhase("done");
  }

  function completeSet(entry: SetLog) {
    unlockSound();
    const nextLogs = logs.map((l, i) => (i === exIdx ? [...l, entry] : l));
    setLogs(nextLogs);

    const exerciseDone = setNo >= current.planned.sets;
    const lastExercise = exIdx + 1 >= exercises.length;
    const ask = exerciseDone && adapts(current.ex);
    if (exerciseDone && lastExercise) {
      keepDraft({ exIdx, setNo, logs: nextLogs, feels });
      if (!ask) return finish(nextLogs, feels);
      setAskFeel(exIdx);
      setPhase("feel");
      return;
    }

    const next = exerciseDone ? { exIdx: exIdx + 1, setNo: 1 } : { exIdx, setNo: setNo + 1 };
    setExIdx(next.exIdx);
    setSetNo(next.setNo);
    setAskFeel(ask ? exIdx : null);
    keepDraft({ ...next, logs: nextLogs, feels });
    if (current.planned.restSec > 0) {
      setRestTotal(current.planned.restSec);
      rest.start(current.planned.restSec);
      setPhase("rest");
    }
  }

  function answerFeel(feel: Feel | null) {
    if (askFeel === null) return;
    const nextFeels = feels.map((f, i) => (i === askFeel ? feel : f));
    setFeels(nextFeels);
    if (phase === "feel") return finish(logs, nextFeels);
    keepDraft({ exIdx, setNo, logs, feels: nextFeels });
  }

  function skipExercise() {
    if (exIdx + 1 >= exercises.length) return finish(logs, feels);
    setExIdx(exIdx + 1);
    setSetNo(1);
    keepDraft({ exIdx: exIdx + 1, setNo: 1, logs, feels });
  }

  function quit() {
    if (!window.confirm("Quit this workout? Nothing from this session will be saved.")) return;
    clearDraft();
    router.push("/plan");
  }

  if (exercises.length === 0) {
    return (
      <Centered title="Nothing to do" text="This day has no exercises.">
        <Link href="/plan" className="btn btn-primary px-10">
          Back to my plan
        </Link>
      </Centered>
    );
  }

  // ───── Intro ─────
  if (phase === "intro") {
    return (
      <div className="mx-auto w-full max-w-md px-5 py-8 animate-rise">
        <p className="text-sm font-semibold text-accent">Day {day.day}</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{day.title}</h1>
        <p className="mt-1 text-muted">
          {day.exercises.length} exercises · {totalSets} sets
        </p>

        <div className="mt-5 rounded-2xl bg-tint p-4 text-sm">
          <p className="font-bold text-accent">Warm up first (about 5 minutes)</p>
          <p className="mt-1">March in place, circle your arms and hips, and do a few easy bodyweight squats.</p>
        </div>

        <ol className="card mt-5 divide-y divide-line">
          {day.exercises.map((p, i) => (
            <li key={p.exerciseId} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <span className="font-semibold">
                {i + 1}. {exerciseById.get(p.exerciseId)?.name}
              </span>
              <span className="shrink-0 text-muted">
                {p.sets} × {p.unit === "seconds" ? `${p.reps}s` : p.reps}
                {p.kg ? ` · ${p.kg} kg` : ""}
              </span>
            </li>
          ))}
        </ol>

        {draft && (
          <button className="btn btn-primary mt-6 w-full" onClick={() => begin(draft)}>
            <PlayIcon size={18} /> Continue where you stopped
          </button>
        )}
        <div className={["flex gap-3", draft ? "mt-3" : "mt-6"].join(" ")}>
          <Link href="/plan" className="btn btn-ghost">
            Back
          </Link>
          <button className={["btn flex-1", draft ? "btn-ghost" : "btn-primary"].join(" ")} onClick={() => begin(null)}>
            {!draft && <PlayIcon size={18} />} {draft ? "Start again" : "Start workout"}
          </button>
        </div>
      </div>
    );
  }

  // ───── Done ─────
  if (phase === "done" && outcome) {
    // "day" has already been recalculated from the log we just saved, so it holds NEXT time's targets.
    return <Summary outcome={outcome} next={day.exercises} />;
  }

  // ───── Work / Rest share a frame: top bar with quit + progress ─────
  const pct = Math.round((doneCount / totalSets) * 100);

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 py-5">
      <div className="flex items-center gap-3">
        <button onClick={quit} className="btn btn-ghost btn-sm !px-3" aria-label="Quit workout">
          <XIcon size={18} />
        </button>
        <div
          className="h-2.5 flex-1 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-label="Workout progress"
        >
          <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>
        <span className="text-xs font-semibold text-muted">
          {doneCount}/{totalSets}
        </span>
        <MuteButton />
      </div>

      {phase === "feel" && askFeel !== null ? (
        <div className="flex flex-1 flex-col justify-center py-8 animate-rise">
          <FeelQuestion name={exercises[askFeel].ex.name} value={null} onAnswer={answerFeel} />
          <button className="mt-4 rounded-lg px-2 py-2 text-sm font-semibold text-muted hover:text-foreground" onClick={() => answerFeel(null)}>
            Skip and finish
          </button>
        </div>
      ) : phase === "rest" ? (
        <div key={`rest-${exIdx}-${setNo}`} className="flex flex-1 flex-col items-center justify-center py-8 text-center animate-rise">
          <p className="text-sm font-semibold uppercase tracking-wide text-accent">Rest</p>
          <p className="mt-2 text-8xl font-extrabold tabular-nums" aria-live="off">
            {fmt(rest.remaining)}
          </p>
          <div className="mt-4 h-2 w-48 overflow-hidden rounded-full bg-line" aria-hidden>
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${restTotal ? (rest.remaining / restTotal) * 100 : 0}%` }}
            />
          </div>
          {askFeel !== null && (
            <div className="mt-6 w-full">
              <FeelQuestion name={exercises[askFeel].ex.name} value={feels[askFeel]} onAnswer={answerFeel} />
            </div>
          )}
          <div className="card mt-6 w-full p-4 text-left">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Up next</p>
            <p className="mt-1 text-lg font-bold">{current.ex.name}</p>
            <p className="text-sm text-muted">
              Set {setNo} of {current.planned.sets} · {target(current.planned)}
            </p>
          </div>
          <div className="mt-6 flex w-full gap-3">
            <button className="btn btn-ghost flex-1" onClick={() => rest.addTime(15)}>
              +15s
            </button>
            <button
              className="btn btn-primary flex-1"
              onClick={() => {
                rest.stop();
                setPhase("work");
              }}
            >
              Skip rest
            </button>
          </div>
        </div>
      ) : (
        <WorkSet
          // key= gives every set its own fresh timer and inputs
          key={`${exIdx}-${setNo}-${current.ex.id}`}
          planned={current.planned}
          ex={current.ex}
          heading={`Exercise ${exIdx + 1} of ${exercises.length}`}
          setNo={setNo}
          previous={logs[exIdx][logs[exIdx].length - 1]}
          onDone={completeSet}
        >
          {/* Swapping mid-exercise would mix two exercises in one log, so only before the first set. */}
          {logs[exIdx].length === 0 && <SwapExercise planned={current.planned} dayIds={ids} profile={profile} />}
          <div className="mt-3 flex justify-between text-sm font-semibold text-muted">
            <button className="rounded-lg px-2 py-2 hover:text-foreground" onClick={skipExercise}>
              Skip exercise
            </button>
            <button className="rounded-lg px-2 py-2 hover:text-foreground" onClick={() => finish(logs, feels)}>
              End workout here
            </button>
          </div>
        </WorkSet>
      )}
    </div>
  );
}

// ───────────────────────── One set ─────────────────────────

function WorkSet({ planned, ex, heading, setNo, previous, onDone, children }: {
  planned: PlannedExercise;
  ex: Exercise;
  heading: string;
  setNo: number;
  previous?: SetLog; // the set before this one, to pre-fill the weight
  onDone: (entry: SetLog) => void;
  children: React.ReactNode;
}) {
  const timed = planned.unit === "seconds";
  const loaded = isLoaded(ex);
  const work = useCountdown(alertUser);
  const [reps, setReps] = useState(String(planned.reps));
  const [kg, setKg] = useState(String(previous ? (previous.kg ?? "") : (planned.kg ?? "")));

  function done() {
    if (timed) {
      // Stopped the timer early? Log the seconds really held.
      return onDone({ reps: work.running ? Math.max(1, planned.reps - work.remaining) : planned.reps });
    }
    const weight = Number(kg);
    onDone({
      reps: reps === "" ? planned.reps : Number(reps),
      ...(loaded && weight > 0 ? { kg: Math.min(MAX_KG, weight) } : {}),
    });
  }

  return (
    <div className="flex flex-1 flex-col py-6 animate-rise">
      <p className="text-sm font-semibold text-accent">{heading}</p>
      <h1 className="mt-1 text-3xl font-extrabold leading-tight tracking-tight">{ex.name}</h1>
      <p className="mt-1 text-muted">
        Set {setNo} of {planned.sets} · Goal: {target(planned)}
      </p>
      {setNo === 1 && planned.coachNote && (
        <p className="mt-3 rounded-xl bg-tint px-3 py-2 text-sm font-medium text-accent">{planned.coachNote}</p>
      )}

      {demoFor(ex.id) && (
        <div className="mx-auto mt-5 w-full max-w-[220px]">
          <ExerciseDemo exerciseId={ex.id} name={ex.name} />
        </div>
      )}

      {timed ? (
        <div className="card mt-4 flex flex-col items-center justify-center px-4 py-6">
          <p className="text-7xl font-extrabold tabular-nums">
            {work.running || work.finished ? fmt(work.remaining) : fmt(planned.reps)}
          </p>
          <p className="mt-1 text-sm font-medium text-muted">
            {work.finished ? "Time! Nice work" : work.running ? "Keep going" : "seconds"}
          </p>
          {!work.running && !work.finished && (
            <button
              className="btn btn-ghost btn-sm mt-4"
              onClick={() => {
                unlockSound();
                work.start(planned.reps);
              }}
            >
              <PlayIcon size={16} /> Start timer
            </button>
          )}
        </div>
      ) : (
        <div className={["mt-4 grid gap-3", loaded ? "grid-cols-2" : "grid-cols-1"].join(" ")}>
          {loaded && (
            <Stepper
              label={ex.equipment.includes("dumbbells") ? "kg (each dumbbell)" : "kg"}
              value={kg}
              onChange={setKg}
              step={2.5}
              max={MAX_KG}
              decimal
            />
          )}
          <Stepper label="reps done" value={reps} onChange={setReps} step={1} max={100} />
        </div>
      )}

      <button className="btn btn-primary mt-4 w-full text-lg" onClick={done}>
        <CheckIcon size={20} /> Set done
      </button>

      <ol className="mt-5 list-decimal space-y-1.5 pl-5 text-sm text-muted marker:font-semibold marker:text-accent">
        {ex.instructions.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      {ex.tips[0] && <p className="mt-3 rounded-xl bg-tint px-3 py-2 text-sm font-medium text-accent">Tip: {ex.tips[0]}</p>}

      <div className="mt-auto pt-6">
        {children}
        <p className="mt-1 text-center text-xs text-muted">Sharp pain? Stop and tell a coach or doctor.</p>
      </div>
    </div>
  );
}

// A number with − and + buttons: quicker than a keyboard with tired hands. Typing works too.
function Stepper({ label, value, onChange, step, max, decimal = false }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  step: number;
  max: number;
  decimal?: boolean;
}) {
  const move = (by: number) => onChange(String(Math.min(max, Math.max(0, Math.round((Number(value) + by) * 10) / 10))));
  return (
    <div className="card px-2 py-3 text-center">
      <input
        value={value}
        onChange={(e) => {
          const v = e.target.value.replace(",", ".");
          if (v === "" || ((decimal ? /^\d{1,3}(\.\d?)?$/ : /^\d{1,3}$/).test(v) && Number(v) <= max)) onChange(v);
        }}
        onFocus={(e) => e.target.select()}
        inputMode={decimal ? "decimal" : "numeric"}
        placeholder="–"
        aria-label={label}
        className="w-full rounded-lg bg-transparent text-center text-4xl font-extrabold tabular-nums outline-none focus:bg-tint"
      />
      <p className="text-xs font-medium text-muted">{label}</p>
      <div className="mt-2 flex justify-center gap-2">
        <button type="button" className="btn btn-ghost btn-sm !px-5" aria-label={`Less ${label}`} onClick={() => move(-step)}>
          −
        </button>
        <button type="button" className="btn btn-ghost btn-sm !px-5" aria-label={`More ${label}`} onClick={() => move(step)}>
          +
        </button>
      </div>
    </div>
  );
}

const FEELS: { value: Feel; label: string }[] = [
  { value: "easy", label: "Too easy" },
  { value: "right", label: "Just right" },
  { value: "hard", label: "Too hard" },
];

function FeelQuestion({ name, value, onAnswer }: { name: string; value: Feel | null; onAnswer: (f: Feel) => void }) {
  return (
    <div className="card p-4 text-center">
      <p className="font-bold">How was {name}?</p>
      <p className="text-xs text-muted">Your answer sets your next workout.</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {FEELS.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={value === f.value}
            onClick={() => onAnswer(f.value)}
            className={["btn btn-sm !px-2", value === f.value ? "btn-primary" : "btn-ghost"].join(" ")}
          >
            {f.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function MuteButton() {
  const muted = useMuted() ?? false;
  return (
    <button className="rounded-lg px-1 py-2 text-xs font-semibold text-muted hover:text-foreground" aria-pressed={muted} onClick={() => setMuted(!muted)}>
      {muted ? "Sound off" : "Sound on"}
    </button>
  );
}

// ───────────────────────── Summary ─────────────────────────

// What was learned from this workout: records, and what the coach changed for next time.
function Learned({ outcome, next }: { outcome: Outcome; next: PlannedExercise[] }) {
  const changes = next.filter((x) => outcome.trained.includes(x.exerciseId) && (x.change === "up" || x.change === "down"));
  return (
    <>
      {!outcome.logSaved && (
        <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-600 dark:text-red-400">
          Your browser is blocking storage, so your sets could not be saved.
        </p>
      )}
      {outcome.records.length > 0 && (
        <div className="card mt-4 p-4 text-left">
          <p className="text-sm font-bold text-accent">New personal best</p>
          <ul className="mt-2 space-y-1.5">
            {outcome.records.map((r) => (
              <li key={r.exerciseId} className="text-sm">
                <span className="font-bold">{exerciseById.get(r.exerciseId)?.name}</span>{" "}
                <span className="text-muted">
                  · {fmtMeasure(r.value, r.measure)} (was {fmtMeasure(r.previous, r.measure)})
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {changes.length > 0 && (
        <div className="card mt-4 p-4 text-left">
          <p className="text-sm font-bold text-accent">Changed for next time</p>
          <ul className="mt-2 space-y-2">
            {changes.map((x) => (
              <li key={x.exerciseId} className="text-sm">
                <span className="font-bold">{exerciseById.get(x.exerciseId)?.name}</span>{" "}
                <span className="text-muted">
                  · {target(x)}. {x.coachNote}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function Summary({ outcome, next }: { outcome: Outcome; next: PlannedExercise[] }) {
  const { result } = outcome;
  if (result.status === "completed") {
    const info = levelInfo(result.totalXp);
    const leveledUp = result.levelAfter > result.levelBefore;
    return (
      <div className="mx-auto w-full max-w-md px-5 py-10 text-center animate-rise">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary text-on-primary">
          <TrophyIcon size={32} />
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Workout complete!</h1>
        <p className="mt-3 text-5xl font-extrabold text-accent">+{result.xpGained} XP</p>

        {leveledUp && (
          <p className="mt-4 rounded-2xl bg-primary px-4 py-3 text-lg font-extrabold text-on-primary">
            Level up! You are now Level {result.levelAfter}: {result.title}
          </p>
        )}

        <div className="card mt-6 p-4 text-left">
          <XpBar info={info} />
          <p className="mt-4 flex items-center gap-2 text-sm font-semibold">
            <span className={result.streakWeeks > 0 ? "text-orange-500" : "text-muted"}>
              <FlameIcon size={20} />
            </span>
            {result.streakWeeks > 0
              ? `${result.streakWeeks} week streak`
              : "Do 2 workouts this week to start a streak"}
          </p>
        </div>

        {result.newBadges.length > 0 && (
          <div className="card mt-4 p-4 text-left">
            <p className="text-sm font-bold text-accent">New badge{result.newBadges.length > 1 ? "s" : ""}</p>
            <ul className="mt-2 space-y-1.5">
              {result.newBadges.map((b) => (
                <li key={b.id} className="text-sm">
                  <span className="font-bold">{b.name}</span> <span className="text-muted">· {b.description}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Learned outcome={outcome} next={next} />
        <SummaryButtons />
      </div>
    );
  }

  const message =
    result.status === "repeat"
      ? { title: "Nice, you did it again!", text: "You already earned XP for this workout this week. Repeats are great practice, but they do not earn extra XP." }
      : result.status === "incomplete"
        ? { title: "Workout ended early", text: `You finished ${result.setsDone} of ${result.totalSets} sets. They are saved in your history. Complete at least 60% of the sets to earn XP.` }
        : { title: "Could not save your progress", text: "Your browser is blocking storage (private mode?). Your workout is fine, but we could not record the XP." };

  return (
    <div className="mx-auto w-full max-w-md px-5 py-10 text-center animate-rise">
      <h1 className="text-3xl font-extrabold tracking-tight">{message.title}</h1>
      <p className="mt-3 text-muted">{message.text}</p>
      <Learned outcome={outcome} next={next} />
      <SummaryButtons />
    </div>
  );
}

function SummaryButtons() {
  return (
    <div className="mt-8 flex flex-col gap-3">
      <Link href="/plan" className="btn btn-primary">
        Back to my plan
      </Link>
      <Link href="/progress" className="btn btn-ghost">
        See my progress
      </Link>
    </div>
  );
}
