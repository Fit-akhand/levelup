"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import ExerciseDemo from "./ExerciseDemo";
import SaveProgress from "./SaveProgress";
import XpBar from "./XpBar";
import {
  ArrowLeftIcon,
  CheckIcon,
  FlameIcon,
  PlayIcon,
  TrophyIcon,
  VolumeIcon,
  VolumeOffIcon,
  XIcon,
} from "./Icons";
import { library } from "@/data/library";
import { demoFor } from "@/lib/demo/exerciseDemos";
import { levelInfo } from "@/lib/gamification";
import { recordSession, type SessionResult } from "@/lib/progress";
import { isTeen } from "@/lib/engine/rules";
import { alertUser, setMuted, unlockSound, useMuted } from "@/lib/sound";
import {
  MAX_KG,
  adapts,
  fmtMeasure,
  isLoaded,
  newRecords,
  type Feel,
  type PersonalRecord,
  type SetLog,
  type TrainingSession,
} from "@/lib/training";
import { addSession, clearDraft, readDraft, readSessions, saveDraft } from "@/lib/trainingStore";
import { useWakeLock } from "@/lib/useWakeLock";
import SwapExercise from "./SwapExercise";
import { useProfile } from "@/lib/storage";
import { useCountdown } from "@/lib/useCountdown";
import { usePlan } from "@/lib/usePlan";
import type { Exercise, PlanDay, PlannedExercise, UserProfile } from "@/lib/types";

const exerciseById = new Map(library.map((e) => [e.id, e]));

type Phase = "intro" | "work" | "rest" | "feel" | "done";

function fmt(seconds: number): string {
  if (seconds < 60) return String(seconds);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function target(p: PlannedExercise): string {
  const amount = p.unit === "seconds" ? `${p.reps}s hold` : `${p.reps} reps`;
  return p.kg ? `${amount} · ${p.kg} kg` : amount;
}

export default function WorkoutPlayer() {
  const params = useParams<{ day: string }>();
  const profile = useProfile();

  if (profile === undefined) {
    return <div className="p-10 text-center font-mono text-sm text-muted">LOADING SESSION…</div>;
  }
  if (profile === null) {
    return (
      <Centered title="No active program" text="Configure your baseline plan first, then launch a workout.">
        <Link href="/onboarding" className="btn btn-primary px-8">
          Build program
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
      <Centered title="Session not found" text="That training day is not part of your current split.">
        <Link href="/plan" className="btn btn-primary px-8">
          Return to plan
        </Link>
      </Centered>
    );
  }
  return <Session key={`${plan.week}-${day.day}`} day={day} week={plan.week} profile={profile} />;
}

function Centered({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <h1 className="text-2xl font-black uppercase tracking-tight">{title}</h1>
      <p className="max-w-sm text-sm text-muted">{text}</p>
      {children}
    </main>
  );
}

interface Outcome {
  result: SessionResult;
  records: PersonalRecord[];
  trained: string[];
  logSaved: boolean;
}

function Session({ day, week, profile }: { day: PlanDay; week: number; profile: UserProfile }) {
  const router = useRouter();
  const exercises = useMemo(
    () =>
      day.exercises.flatMap((planned) => {
        const ex = exerciseById.get(planned.exerciseId);
        return ex ? [{ planned, ex }] : [];
      }),
    [day],
  );
  const ids = exercises.map((x) => x.ex.id);
  const totalSets = exercises.reduce((n, x) => n + x.planned.sets, 0);

  const [draft] = useState(() => readDraft(week, day.day, ids));
  const [phase, setPhase] = useState<Phase>("intro");
  const [exIdx, setExIdx] = useState(0);
  const [setNo, setSetNo] = useState(1);
  const [logs, setLogs] = useState<SetLog[][]>(() => exercises.map(() => []));
  const [feels, setFeels] = useState<(Feel | null)[]>(() => exercises.map(() => null));
  const [askFeel, setAskFeel] = useState<number | null>(null);
  const [restTotal, setRestTotal] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const rest = useCountdown(() => {
    alertUser();
    setPhase("work");
  });
  // Every new screen starts at the top, so the close button is never left hidden under the header.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [phase, exIdx]);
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
    const session: TrainingSession = {
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      week,
      day: day.day,
      title: day.title,
      exercises: exercises.flatMap(({ ex, planned }, i) =>
        finalLogs[i].length === 0
          ? []
          : [
              {
                exerciseId: ex.id,
                unit: planned.unit,
                target: planned.reps,
                sets: finalLogs[i],
                feel: finalFeels[i] ?? undefined,
              },
            ],
      ),
    };
    const records = newRecords(readSessions(), session, isTeen(profile.age));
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
    if (!window.confirm("Exit this workout? Unfinished progress from this session will be discarded.")) return;
    clearDraft();
    router.push("/plan");
  }

  if (exercises.length === 0) {
    return (
      <Centered title="Empty session" text="This day has no prescribed movements.">
        <Link href="/plan" className="btn btn-primary px-8">
          Back to plan
        </Link>
      </Centered>
    );
  }

  // ───── Pre-Flight Intro ─────
  if (phase === "intro") {
    return (
      <div className="mx-auto w-full max-w-lg px-5 py-8 animate-rise">
        <div className="card overflow-hidden">
          <div className="border-b border-line bg-surface-ink p-5 text-surface-ink-fg">
            <p className="kicker text-amber-300">
              Week {String(week).padStart(2, "0")} · Day {String(day.day).padStart(2, "0")} Briefing
            </p>
            <h1 className="mt-1 text-2xl font-black uppercase tracking-tight sm:text-3xl">{day.title}</h1>
            <p className="mt-1 font-mono text-xs text-surface-ink-muted">
              {day.exercises.length} MOVEMENTS · {totalSets} TOTAL WORKING SETS
            </p>
          </div>

          <div className="p-5">
            <div className="rounded-xl border border-amber/30 bg-amber-soft p-3.5 text-xs leading-relaxed">
              <p className="font-bold uppercase tracking-wider text-amber">5-Minute Warm-Up Protocol</p>
              <p className="mt-1 text-foreground">
                March briskly in place, circle shoulders and hips through full range, and perform 8 slow bodyweight
                squats before loading your first set.
              </p>
            </div>

            <ol className="mt-4 divide-y divide-line rounded-xl border border-line bg-surface-2/40">
              {day.exercises.map((p, i) => (
                <li key={p.exerciseId} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                  <span className="flex items-center gap-2.5 font-bold">
                    <span className="font-mono text-xs text-muted">{String(i + 1).padStart(2, "0")}</span>
                    {exerciseById.get(p.exerciseId)?.name}
                  </span>
                  <span className="shrink-0 font-mono text-xs font-semibold text-muted">
                    {p.sets}×{p.unit === "seconds" ? `${p.reps}s` : p.reps}
                    {p.kg ? ` · ${p.kg}kg` : ""}
                  </span>
                </li>
              ))}
            </ol>

            {draft && (
              <button className="btn btn-primary mt-5 w-full" onClick={() => begin(draft)}>
                <PlayIcon size={17} /> Resume unfinished session
              </button>
            )}

            <div className={["flex gap-3", draft ? "mt-3" : "mt-5"].join(" ")}>
              <Link href="/plan" className="btn btn-ghost">
                <ArrowLeftIcon size={16} /> Plan
              </Link>
              <button
                className={["btn flex-1", draft ? "btn-ghost" : "btn-primary"].join(" ")}
                onClick={() => begin(null)}
              >
                {!draft && <PlayIcon size={17} />} {draft ? "Restart from Set 1" : "Launch workout"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ───── Post-Session Summary ─────
  if (phase === "done" && outcome) {
    return <Summary outcome={outcome} next={day.exercises} />;
  }

  // ───── Active Cockpit Frame ─────
  const pct = Math.round((doneCount / totalSets) * 100);
  const ringRadius = 78;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const restFraction = restTotal > 0 ? Math.max(0, Math.min(1, rest.remaining / restTotal)) : 0;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-5 py-4">
      {/* Cockpit HUD Header */}
      <div className="flex items-center gap-3">
        <button onClick={quit} className="btn btn-ghost btn-sm !px-2.5" aria-label="Quit workout">
          <XIcon size={17} />
        </button>
        <div
          className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-label="Workout progress"
        >
          <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>
        <span className="font-mono text-xs font-bold text-foreground">
          {doneCount}/{totalSets}
        </span>
        <MuteButton />
      </div>

      {phase === "feel" && askFeel !== null ? (
        <div className="flex flex-1 flex-col justify-center py-8 animate-rise">
          <FeelQuestion name={exercises[askFeel].ex.name} value={null} onAnswer={answerFeel} />
          <button
            className="mt-4 rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wider text-muted hover:text-foreground"
            onClick={() => answerFeel(null)}
          >
            Skip feedback & finish →
          </button>
        </div>
      ) : phase === "rest" ? (
        <div
          key={`rest-${exIdx}-${setNo}`}
          className="flex flex-1 flex-col items-center justify-center py-6 text-center animate-rise"
        >
          <span className="kicker text-accent">Recovery Interval</span>

          {/* Circular SVG Ring Countdown */}
          <div className="relative mt-4 flex h-48 w-48 items-center justify-center">
            <svg width="192" height="192" viewBox="0 0 192 192" className="-rotate-90" aria-hidden="true">
              <circle cx="96" cy="96" r={ringRadius} fill="none" stroke="var(--line)" strokeWidth="8" />
              <circle
                cx="96"
                cy="96"
                r={ringRadius}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringCircumference * (1 - restFraction)}
                className="transition-all duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <p className="font-mono text-5xl font-extrabold tabular-nums tracking-tight" aria-live="off">
                {fmt(rest.remaining)}
              </p>
              <p className="mt-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-muted">
                {rest.remaining >= 60 ? "MIN : SEC" : "SECONDS"}
              </p>
            </div>
          </div>

          {askFeel !== null && (
            <div className="mt-5 w-full">
              <FeelQuestion name={exercises[askFeel].ex.name} value={feels[askFeel]} onAnswer={answerFeel} />
            </div>
          )}

          <div className="card mt-5 w-full p-4 text-left">
            <p className="kicker text-muted">On Deck</p>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <p className="font-display text-lg font-extrabold">{current.ex.name}</p>
              <span className="font-mono text-xs font-bold text-accent">
                SET {setNo}/{current.planned.sets}
              </span>
            </div>
            <p className="mt-0.5 font-mono text-xs text-muted">Target: {target(current.planned)}</p>
          </div>

          <div className="mt-5 flex w-full gap-3">
            <button className="btn btn-ghost flex-1 font-mono" onClick={() => rest.addTime(15)}>
              +15s Rest
            </button>
            <button
              className="btn btn-primary flex-1"
              onClick={() => {
                rest.stop();
                setPhase("work");
              }}
            >
              Start next set →
            </button>
          </div>
        </div>
      ) : (
        <WorkSet
          key={`${exIdx}-${setNo}-${current.ex.id}`}
          planned={current.planned}
          ex={current.ex}
          heading={`Movement ${String(exIdx + 1).padStart(2, "0")} of ${String(exercises.length).padStart(2, "0")}`}
          setNo={setNo}
          previous={logs[exIdx][logs[exIdx].length - 1]}
          onDone={completeSet}
        >
          {logs[exIdx].length === 0 && <SwapExercise planned={current.planned} dayIds={ids} profile={profile} />}
          <div className="mt-3 flex justify-between border-t border-line pt-3 text-xs font-bold text-muted">
            <button className="rounded px-2 py-1.5 hover:text-foreground" onClick={skipExercise}>
              Skip movement
            </button>
            <button className="rounded px-2 py-1.5 hover:text-foreground" onClick={() => finish(logs, feels)}>
              Finish session early
            </button>
          </div>
        </WorkSet>
      )}
    </div>
  );
}

function WorkSet({
  planned,
  ex,
  heading,
  setNo,
  previous,
  onDone,
  children,
}: {
  planned: PlannedExercise;
  ex: Exercise;
  heading: string;
  setNo: number;
  previous?: SetLog;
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
      return onDone({ reps: work.running ? Math.max(1, planned.reps - work.remaining) : planned.reps });
    }
    const weight = Number(kg);
    onDone({
      reps: reps === "" ? planned.reps : Number(reps),
      ...(loaded && weight > 0 ? { kg: Math.min(MAX_KG, weight) } : {}),
    });
  }

  return (
    <div className="flex flex-1 flex-col py-5 animate-rise">
      {/* Header & Set Prescription */}
      <div className="flex items-center justify-between gap-2">
        <p className="kicker text-accent">{heading}</p>
        <span className="rounded-md bg-foreground px-2.5 py-0.5 font-mono text-xs font-bold text-background">
          SET {setNo} OF {planned.sets}
        </span>
      </div>

      <h1 className="mt-1.5 text-2xl font-black uppercase leading-tight tracking-tight sm:text-3xl">{ex.name}</h1>
      <p className="mt-0.5 font-mono text-xs font-semibold text-muted">PRESCRIPTION: {target(planned).toUpperCase()}</p>

      {setNo === 1 && planned.coachNote && (
        <p className="mt-3 rounded-lg border border-forest/30 bg-forest-soft px-3 py-2 text-xs font-semibold text-forest">
          Coach: {planned.coachNote}
        </p>
      )}

      {/* Demo + Input Cockpit */}
      {demoFor(ex.id) && (
        <div className="mx-auto mt-4 w-full max-w-[200px]">
          <ExerciseDemo exerciseId={ex.id} name={ex.name} />
        </div>
      )}

      {timed ? (
        <div className="card mt-4 flex flex-col items-center justify-center px-4 py-6">
          <p className="font-mono text-6xl font-extrabold tabular-nums">
            {work.running || work.finished ? fmt(work.remaining) : fmt(planned.reps)}
          </p>
          <p className="mt-1 font-mono text-xs font-bold uppercase tracking-wider text-muted">
            {work.finished ? "HOLD COMPLETE" : work.running ? "HOLD STEADY" : "TARGET SECONDS"}
          </p>
          {!work.running && !work.finished && (
            <button
              className="btn btn-ink btn-sm mt-4 px-5"
              onClick={() => {
                unlockSound();
                work.start(planned.reps);
              }}
            >
              <PlayIcon size={15} /> Start countdown
            </button>
          )}
        </div>
      ) : (
        <div className={["mt-4 grid gap-3", loaded ? "grid-cols-2" : "grid-cols-1"].join(" ")}>
          {loaded && (
            <Stepper
              label={ex.equipment.includes("dumbbells") ? "KG (EACH DB)" : "LOAD (KG)"}
              value={kg}
              onChange={setKg}
              step={2.5}
              max={MAX_KG}
              decimal
            />
          )}
          <Stepper label="REPS COMPLETED" value={reps} onChange={setReps} step={1} max={100} />
        </div>
      )}

      <button className="btn btn-primary mt-4 w-full py-3.5 text-base" onClick={done}>
        <CheckIcon size={19} /> Log Set {setNo} Complete
      </button>

      {/* Form Cues Card */}
      <details className="card mt-4 p-3.5" open={setNo === 1}>
        <summary className="cursor-pointer font-mono text-xs font-bold uppercase tracking-wider text-foreground">
          Execution Cues ({ex.instructions.length})
        </summary>
        <ol className="mt-2.5 list-decimal space-y-1.5 pl-5 text-sm text-muted marker:font-mono marker:text-xs marker:font-bold marker:text-accent">
          {ex.instructions.map((s) => (
            <li key={s} className="leading-snug">
              {s}
            </li>
          ))}
        </ol>
        {ex.tips[0] && (
          <p className="mt-2.5 rounded-lg bg-amber-soft px-3 py-2 text-xs font-semibold text-amber">
            Pro tip: {ex.tips[0]}
          </p>
        )}
      </details>

      <div className="mt-auto pt-5">
        {children}
        <p className="mt-2 text-center text-[11px] text-muted">Sharp joint pain? Stop immediately and consult a coach.</p>
      </div>
    </div>
  );
}

function Stepper({
  label,
  value,
  onChange,
  step,
  max,
  decimal = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  step: number;
  max: number;
  decimal?: boolean;
}) {
  const move = (by: number) =>
    onChange(String(Math.min(max, Math.max(0, Math.round((Number(value) + by) * 10) / 10))));
  return (
    <div className="card p-3 text-center">
      <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted">{label}</p>
      <input
        value={value}
        onChange={(e) => {
          const v = e.target.value.replace(",", ".");
          if (v === "" || ((decimal ? /^\d{1,3}(\.\d?)?$/ : /^\d{1,3}$/).test(v) && Number(v) <= max)) onChange(v);
        }}
        onFocus={(e) => e.target.select()}
        inputMode={decimal ? "decimal" : "numeric"}
        placeholder="0"
        aria-label={label}
        className="mt-1 w-full rounded-lg bg-transparent text-center font-mono text-4xl font-extrabold tabular-nums outline-none focus:bg-surface-2"
      />
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          className="btn btn-ghost btn-sm font-mono text-lg font-bold"
          aria-label={`Less ${label}`}
          onClick={() => move(-step)}
        >
          −
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm font-mono text-lg font-bold"
          aria-label={`More ${label}`}
          onClick={() => move(step)}
        >
          +
        </button>
      </div>
    </div>
  );
}

const FEELS: { value: Feel; label: string; sub: string }[] = [
  { value: "easy", label: "Too Easy", sub: "+ Step up" },
  { value: "right", label: "Solid", sub: "Keep pace" },
  { value: "hard", label: "Tough", sub: "Dial back" },
];

function FeelQuestion({
  name,
  value,
  onAnswer,
}: {
  name: string;
  value: Feel | null;
  onAnswer: (f: Feel) => void;
}) {
  return (
    <div className="card p-4 text-center">
      <p className="kicker text-accent">Adaptive Coach Check</p>
      <p className="mt-1 font-display text-base font-extrabold">How did {name} feel?</p>
      <p className="text-xs text-muted">Calibrates next session&apos;s reps or load.</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {FEELS.map((f) => {
          const active = value === f.value;
          return (
            <button
              key={f.value}
              type="button"
              aria-pressed={active}
              onClick={() => onAnswer(f.value)}
              className={[
                "rounded-xl border-[1.5px] px-2 py-2.5 text-center transition active:scale-95",
                active
                  ? "border-primary bg-primary text-on-primary"
                  : "border-line bg-surface hover:border-line-strong",
              ].join(" ")}
            >
              <span className="block text-xs font-extrabold">{f.label}</span>
              <span className={["block font-mono text-[10px]", active ? "opacity-85" : "text-muted"].join(" ")}>
                {f.sub}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MuteButton() {
  const muted = useMuted() ?? false;
  return (
    <button
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-muted transition hover:border-line-strong hover:text-foreground"
      aria-pressed={muted}
      aria-label={muted ? "Unmute timer sound" : "Mute timer sound"}
      title={muted ? "Sound off" : "Sound on"}
      onClick={() => setMuted(!muted)}
    >
      {muted ? <VolumeOffIcon size={16} /> : <VolumeIcon size={16} />}
    </button>
  );
}

function Learned({ outcome, next }: { outcome: Outcome; next: PlannedExercise[] }) {
  const changes = next.filter(
    (x) => outcome.trained.includes(x.exerciseId) && (x.change === "up" || x.change === "down"),
  );
  return (
    <>
      {!outcome.logSaved && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-semibold text-red-700 dark:text-red-300"
        >
          Browser storage is blocked, so your logged sets could not be saved.
        </p>
      )}
      {outcome.records.length > 0 && (
        <div className="card mt-4 border-amber/40 bg-amber-soft/50 p-4 text-left">
          <p className="kicker text-amber">New Personal Best</p>
          <ul className="mt-2 space-y-1.5">
            {outcome.records.map((r) => (
              <li key={r.exerciseId} className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-bold">{exerciseById.get(r.exerciseId)?.name}</span>
                <span className="font-mono text-xs font-bold text-amber">
                  {fmtMeasure(r.value, r.measure)} (prev {fmtMeasure(r.previous, r.measure)})
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {changes.length > 0 && (
        <div className="card mt-4 p-4 text-left">
          <p className="kicker text-forest">Next Session Adaptation</p>
          <ul className="mt-2 space-y-2">
            {changes.map((x) => (
              <li key={x.exerciseId} className="text-sm">
                <span className="font-bold">{exerciseById.get(x.exerciseId)?.name}</span>{" "}
                <span className="text-xs text-muted">
                  → {target(x)}. {x.coachNote}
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
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-soft text-amber">
          <TrophyIcon size={32} />
        </span>
        <p className="kicker mt-4 text-accent">Session Logged</p>
        <h1 className="mt-1 text-3xl font-black uppercase tracking-tight">Workout complete</h1>
        <p className="mt-2 font-mono text-5xl font-extrabold text-accent">+{result.xpGained} XP</p>

        {leveledUp && (
          <div className="mt-4 rounded-xl bg-primary px-4 py-3 font-display text-lg font-extrabold text-on-primary">
            Rank Up → Level {result.levelAfter}: {result.title}
          </div>
        )}

        <div className="card-ink mt-6 p-5 text-left">
          <XpBar info={info} inverted />
          <p className="mt-4 flex items-center gap-2 border-t border-white/10 pt-3 text-xs font-semibold text-surface-ink-fg">
            <span className={result.streakWeeks > 0 ? "text-amber-400" : "text-surface-ink-muted"}>
              <FlameIcon size={18} />
            </span>
            {result.streakWeeks > 0
              ? `${result.streakWeeks}-week active streak`
              : "Complete 2 sessions this week to ignite your weekly streak"}
          </p>
        </div>

        {result.newBadges.length > 0 && (
          <div className="card mt-4 p-4 text-left">
            <p className="kicker text-amber">Unlocked Achievement{result.newBadges.length > 1 ? "s" : ""}</p>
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
        <SaveProgress />
        <SummaryButtons />
      </div>
    );
  }

  const message =
    result.status === "repeat"
      ? {
          title: "Extra volume logged",
          text: "You already claimed XP for this training day this week. Your sets and personal records are saved in history.",
        }
      : result.status === "incomplete"
        ? {
            title: "Session ended early",
            text: `Logged ${result.setsDone} of ${result.totalSets} sets to your training history. Finish at least 60% of sets to claim session XP.`,
          }
        : {
            title: "Storage unavailable",
            text: "Your browser blocked local storage (private browsing?), so XP could not be recorded.",
          };

  return (
    <div className="mx-auto w-full max-w-md px-5 py-10 text-center animate-rise">
      <h1 className="text-2xl font-black uppercase tracking-tight">{message.title}</h1>
      <p className="mt-2 text-sm text-muted">{message.text}</p>
      <Learned outcome={outcome} next={next} />
      <SaveProgress />
      <SummaryButtons />
    </div>
  );
}

function SummaryButtons() {
  return (
    <div className="mt-8 flex flex-col gap-3">
      <Link href="/plan" className="btn btn-primary">
        Back to training plan
      </Link>
      <Link href="/progress" className="btn btn-ghost">
        Inspect progress & PRs
      </Link>
    </div>
  );
}
