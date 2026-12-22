"use client";

import { useMemo } from "react";
import Link from "next/link";
import BodyWeight from "@/components/BodyWeight";
import ExerciseProgress from "@/components/ExerciseProgress";
import WorkoutHistory from "@/components/WorkoutHistory";
import SaveProgress from "@/components/SaveProgress";
import ProgressSummary from "@/components/ProgressSummary";
import { ArrowRightIcon, LockIcon, TrophyIcon } from "@/components/Icons";
import { LogoMark } from "@/components/Logo";
import { computeBadges } from "@/lib/gamification";
import { isTeen } from "@/lib/engine/rules";
import { useSessions } from "@/lib/trainingStore";
import { useProgress } from "@/lib/progress";
import { useProfile, weekSince } from "@/lib/storage";

export default function ProgressPage() {
  const profile = useProfile();
  const logs = useProgress();
  const sessions = useSessions() ?? [];
  const week = useMemo(() => (profile ? weekSince(profile.startedAt) : 1), [profile]);

  if (profile === undefined || logs === undefined) {
    return <div className="p-10 text-center font-mono text-sm text-muted">LOADING RECORD…</div>;
  }

  if (profile === null) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
        <LogoMark size={52} />
        <p className="kicker text-accent">No Athlete Record</p>
        <h1 className="text-3xl font-black uppercase tracking-tight">Track every rep & PR</h1>
        <p className="max-w-sm text-sm leading-relaxed text-muted">
          Build your training program and log your first workout to start earning XP, streaks, and strength charts.
        </p>
        <Link href="/onboarding" className="btn btn-primary mt-2 px-8">
          Start baseline setup <ArrowRightIcon size={17} />
        </Link>
      </main>
    );
  }

  const list = logs ?? [];
  const badges = computeBadges(list, week);
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-8 sm:py-10">
      <div className="animate-rise">
        <p className="kicker text-accent">Performance Ledger</p>
        <h1 className="mt-1 text-3xl font-black uppercase tracking-tight sm:text-4xl">Athlete progress</h1>

        <div className="mt-5">
          <ProgressSummary profile={profile} />
        </div>
        <SaveProgress />
      </div>

      <ExerciseProgress sessions={sessions} />
      {!isTeen(profile.age) && <BodyWeight />}

      <section aria-label="Achievements" className="mt-8">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-xl font-black uppercase tracking-tight">Milestones & badges</h2>
          <span className="font-mono text-xs font-bold text-muted">
            {unlockedCount} / {badges.length} UNLOCKED
          </span>
        </div>

        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {badges.map((b) => (
            <li
              key={b.id}
              className={[
                "card p-4 transition",
                b.unlocked ? "border-amber/50 bg-surface" : "bg-surface-2/45",
              ].join(" ")}
            >
              <div className="flex items-center justify-between">
                <span
                  className={[
                    "flex h-10 w-10 items-center justify-center rounded-xl",
                    b.unlocked ? "bg-amber-soft text-amber" : "bg-surface-2 text-muted",
                  ].join(" ")}
                >
                  {b.unlocked ? <TrophyIcon size={20} /> : <LockIcon size={18} />}
                </span>
                <span
                  className={[
                    "font-mono text-[10px] font-bold uppercase tracking-wider",
                    b.unlocked ? "text-amber" : "text-muted",
                  ].join(" ")}
                >
                  {b.unlocked ? "EARNED" : "LOCKED"}
                </span>
              </div>
              <p className="mt-3 font-display text-base font-extrabold leading-tight text-foreground">{b.name}</p>
              <p className="mt-1 text-xs leading-snug text-muted">{b.description}</p>
            </li>
          ))}
        </ul>
      </section>

      <WorkoutHistory sessions={sessions} xpLogs={list} />
    </div>
  );
}
