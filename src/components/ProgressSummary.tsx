"use client";

import { useMemo } from "react";
import XpBar from "./XpBar";
import { CheckIcon, FlameIcon } from "./Icons";
import { WEEKLY_MIN, levelInfo, totalXp, weeklyStreak } from "@/lib/gamification";
import { useProgress } from "@/lib/progress";
import { weekSince } from "@/lib/storage";
import type { UserProfile } from "@/lib/types";

export default function ProgressSummary({ profile }: { profile: UserProfile }) {
  const logs = useProgress();
  const week = useMemo(() => weekSince(profile.startedAt), [profile.startedAt]);

  if (logs === undefined) return null;

  const list = logs ?? [];
  const info = levelInfo(totalXp(list));
  const streak = weeklyStreak(list, week);
  const completedThisWeek = Math.min(streak.thisWeek, WEEKLY_MIN);

  return (
    <section className="card-ink p-5" aria-label="Athlete status">
      <XpBar info={info} inverted />
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-sm">
        <div className="flex items-center gap-2.5 rounded-xl bg-white/6 px-3.5 py-2.5">
          <span className={streak.weeks > 0 ? "text-amber-400" : "text-surface-ink-muted"}>
            <FlameIcon size={20} />
          </span>
          <div>
            <p className="font-display text-base font-extrabold leading-tight">
              {streak.weeks} {streak.weeks === 1 ? "Week" : "Weeks"}
            </p>
            <p className="text-[11px] font-medium text-surface-ink-muted">Active streak</p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl bg-white/6 px-3.5 py-2.5">
          <div>
            <p className="font-display text-base font-extrabold leading-tight">
              {completedThisWeek} / {WEEKLY_MIN}
            </p>
            <p className="text-[11px] font-medium text-surface-ink-muted">Weekly streak target</p>
          </div>
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {Array.from({ length: WEEKLY_MIN }).map((_, idx) => {
              const filled = idx < completedThisWeek;
              return (
                <span
                  key={idx}
                  className={[
                    "flex h-5 w-5 items-center justify-center rounded-full border text-[10px]",
                    filled
                      ? "border-emerald-400 bg-emerald-400/20 text-emerald-300"
                      : "border-white/20 text-transparent",
                  ].join(" ")}
                >
                  <CheckIcon size={11} />
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
