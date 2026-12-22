"use client";

import Link from "next/link";
import { isTeen } from "@/lib/engine/rules";
import { library } from "@/data/library";
import { LEVEL_LABEL, PLACE_LABEL, goalLabel } from "@/lib/labels";
import { clearProfile } from "@/lib/storage";
import { clearProgress, useProgress } from "@/lib/progress";
import { clearDraft, clearSwaps } from "@/lib/trainingStore";
import { usePlan } from "@/lib/usePlan";
import type { Exercise, PlanDay, PlannedExercise, UserProfile } from "@/lib/types";
import { ArrowRightIcon, CheckIcon, ChevronDownIcon, ClockIcon, InfoIcon, PlayIcon } from "./Icons";
import ExerciseDemo from "./ExerciseDemo";
import ReminderSettings from "./ReminderSettings";
import SwapExercise from "./SwapExercise";
import ProgressSummary from "./ProgressSummary";
import WelcomeOffer from "./WelcomeOffer";

const exerciseById = new Map(library.map((e) => [e.id, e]));

function amount(x: PlannedExercise): string {
  const base = x.unit === "seconds" ? `${x.sets}×${x.reps}s` : `${x.sets}×${x.reps}`;
  return x.kg ? `${base} · ${x.kg}kg` : base;
}

function kindLabel(e: Exercise): string {
  if (e.pattern === "cardio") return "Cardio";
  if (e.pattern === "mobility" || e.pattern === "breathing") return e.type === "yoga" ? "Yoga" : "Mobility";
  if (e.pattern === "core") return "Core";
  return e.role === "compound" ? "Compound" : "Isolation";
}

function estimateMinutes(day: PlanDay): number {
  const seconds = day.exercises.reduce((total, x) => {
    const work = x.unit === "seconds" ? x.reps : x.reps * 3;
    return total + x.sets * (work + x.restSec);
  }, 0);
  return Math.round(seconds / 60) + 5;
}

export default function PlanView({ profile }: { profile: UserProfile }) {
  const teen = isTeen(profile.age);
  const plan = usePlan(profile);
  const logs = useProgress();
  const isDone = (dayNo: number) => (logs ?? []).some((l) => l.week === plan.week && l.day === dayNo);

  const totalExercises = plan.days.reduce((n, d) => n + d.exercises.length, 0);
  const avgMinutes = Math.round(plan.days.reduce((n, d) => n + estimateMinutes(d), 0) / plan.days.length);
  const completedDaysCount = plan.days.filter((d) => isDone(d.day)).length;
  const nextUpDay = plan.days.find((d) => !isDone(d.day));

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-8 sm:py-10">
      {/* Masthead */}
      <div className="animate-rise">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="kicker text-accent">
              Week {String(plan.week).padStart(2, "0")} · Training Block
            </p>
            <h1 className="mt-1 text-3xl font-black uppercase tracking-tight sm:text-4xl">Your training plan</h1>
          </div>
          <p className="font-mono text-xs font-bold text-muted">
            {completedDaysCount}/{plan.days.length} SESSIONS LOGGED
          </p>
        </div>

        <div className="mt-3.5 flex flex-wrap gap-2">
          {[goalLabel(profile.goal, teen), LEVEL_LABEL[profile.level], PLACE_LABEL[profile.place]].map((chip) => (
            <span key={chip} className="tag">
              {chip}
            </span>
          ))}
        </div>

        {/* Next Session Spotlight Banner */}
        {nextUpDay && (
          <div className="mt-5 flex flex-col justify-between gap-4 rounded-2xl border-[1.5px] border-primary/50 bg-primary-soft/60 p-4 sm:flex-row sm:items-center">
            <div>
              <p className="kicker text-accent">Up Next · Day {String(nextUpDay.day).padStart(2, "0")}</p>
              <p className="mt-0.5 font-display text-lg font-extrabold text-foreground">{nextUpDay.title}</p>
              <p className="text-xs font-medium text-muted">
                ~{estimateMinutes(nextUpDay)} min · {nextUpDay.exercises.length} movements
              </p>
            </div>
            <Link href={`/workout/${nextUpDay.day}`} className="btn btn-primary shrink-0 px-6">
              <PlayIcon size={16} /> Start Day {nextUpDay.day}
            </Link>
          </div>
        )}

        <div className="mt-5 space-y-4">
          <ProgressSummary profile={profile} />
          <WelcomeOffer />
        </div>

        {/* Architectural Stats Ledger */}
        <dl className="card mt-5 grid grid-cols-3 divide-x divide-line overflow-hidden">
          {[
            { label: "Days / Week", value: String(plan.days.length) },
            { label: "Movements", value: String(totalExercises) },
            { label: "Avg Session", value: `${avgMinutes}m` },
          ].map((s) => (
            <div key={s.label} className="px-3 py-3.5 text-center">
              <dd className="font-display text-2xl font-black tracking-tight">{s.value}</dd>
              <dt className="mt-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                {s.label}
              </dt>
            </div>
          ))}
        </dl>

        <ReminderSettings />

        {/* Coaching Notes */}
        <div className="card mt-5 p-4">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
            <span className="text-accent"><InfoIcon size={16} /></span> Block Guidelines
          </p>
          <ul className="mt-2.5 space-y-1.5 text-sm text-muted">
            {plan.notes.map((n) => (
              <li key={n} className="flex gap-2 leading-snug">
                <span className="font-mono text-accent">·</span>
                <span>{n}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Session Cards */}
      <div className="mt-8 space-y-5">
        {plan.days.map((day, i) => {
          const done = isDone(day.day);
          return (
            <section
              key={day.day}
              className="card animate-rise overflow-hidden"
              style={{ animationDelay: `${Math.min(i, 5) * 60}ms` }}
            >
              <header className="flex items-center gap-3.5 border-b border-line bg-surface-2/65 px-4 py-3.5">
                <span
                  className={[
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg font-mono text-sm font-extrabold",
                    done ? "bg-forest text-white dark:text-black" : "bg-foreground text-background",
                  ].join(" ")}
                >
                  {done ? <CheckIcon size={18} /> : `D${day.day}`}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-display text-lg font-extrabold leading-tight">{day.title}</h2>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-muted">
                    {done ? (
                      <span className="font-bold text-forest">Completed this week</span>
                    ) : (
                      <>
                        <ClockIcon size={13} /> ~{estimateMinutes(day)} min · {day.exercises.length} movements
                      </>
                    )}
                  </p>
                </div>
                <Link
                  href={`/workout/${day.day}`}
                  className={["btn btn-sm shrink-0", done ? "btn-ghost" : "btn-primary"].join(" ")}
                >
                  <PlayIcon size={13} /> {done ? "Repeat" : "Start"}
                </Link>
              </header>

              <ol className="divide-y divide-line">
                {day.exercises.map((x, idx) => {
                  const e = exerciseById.get(x.exerciseId);
                  if (!e) return null;
                  return (
                    <li key={x.exerciseId}>
                      <details className="group">
                        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 transition hover:bg-surface-2/50 [&::-webkit-details-marker]:hidden">
                          <span className="w-5 shrink-0 font-mono text-xs font-bold text-muted">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-bold leading-snug text-foreground">{e.name}</span>
                            <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                              <span>{kindLabel(e)}</span>
                              {x.change === "up" && (
                                <span className="rounded bg-forest-soft px-1.5 py-0.2 font-mono text-[10px] font-bold text-forest">
                                  ↑ PROGRESSED
                                </span>
                              )}
                              {x.swappedFrom && (
                                <span className="rounded bg-surface-2 px-1.5 py-0.2 font-mono text-[10px] font-bold text-muted">
                                  SWAPPED
                                </span>
                              )}
                            </span>
                          </span>
                          <span className="shrink-0 text-right">
                            <span className="inline-block rounded-md border border-line bg-surface-2 px-2.5 py-1 font-mono text-xs font-bold text-foreground">
                              {amount(x)}
                            </span>
                            {x.restSec > 0 && (
                              <span className="mt-0.5 block font-mono text-[11px] text-muted">
                                {x.restSec}s rest
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 text-muted transition-transform group-open:rotate-180">
                            <ChevronDownIcon size={17} />
                          </span>
                        </summary>

                        <div className="border-t border-line/60 bg-surface-2/30 px-4 py-4 sm:pl-12">
                          {x.coachNote && (
                            <p className="mb-3 rounded-lg border border-forest/30 bg-forest-soft px-3 py-2 text-xs font-semibold text-forest">
                              Coach note: {x.coachNote}
                            </p>
                          )}

                          <div className="grid gap-4 sm:grid-cols-12 sm:items-start">
                            <div className="max-w-[210px] sm:col-span-4">
                              <ExerciseDemo exerciseId={e.id} name={e.name} />
                            </div>
                            <div className="space-y-3 text-sm sm:col-span-8">
                              <ol className="list-decimal space-y-1.5 pl-5 text-foreground/90 marker:font-mono marker:text-xs marker:font-bold marker:text-accent">
                                {e.instructions.map((step) => (
                                  <li key={step} className="leading-relaxed">
                                    {step}
                                  </li>
                                ))}
                              </ol>
                              {e.tips.length > 0 && (
                                <p className="rounded-lg bg-amber-soft px-3 py-2 text-xs font-semibold text-amber">
                                  Form cue: {e.tips[0]}
                                </p>
                              )}
                              <p className="font-mono text-[11px] text-muted">
                                TARGETS: {e.muscles.join(", ").toUpperCase()} · GEAR:{" "}
                                {e.equipment.join(", ").toUpperCase()}
                              </p>
                              <SwapExercise
                                planned={x}
                                dayIds={day.exercises.map((d) => d.exerciseId)}
                                profile={profile}
                              />
                            </div>
                          </div>
                        </div>
                      </details>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>

      {/* Footer Actions */}
      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
        <Link
          href="/diet"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground hover:text-accent"
        >
          View matching Indian meal plan <ArrowRightIcon size={16} />
        </Link>
        <Link
          href="/onboarding"
          onClick={(e) => {
            if (
              !window.confirm(
                "Rebuild your program? This resets your current split, swaps, XP, and weekly streak. Past logged workouts remain in history.",
              )
            ) {
              e.preventDefault();
              return;
            }
            clearProfile();
            clearProgress();
            clearSwaps();
            clearDraft();
          }}
          className="btn btn-ghost btn-sm text-muted"
        >
          Reconfigure program
        </Link>
      </div>
    </div>
  );
}
