"use client";

import { useMemo, useState } from "react";
import DietSetup from "./DietSetup";
import { InfoIcon, ShieldIcon, ShuffleIcon, SlidersIcon } from "./Icons";
import { foods } from "@/data/foods";
import { meals } from "@/data/meals";
import { generateDiet } from "@/lib/diet/generateDiet";
import { computeTargets } from "@/lib/diet/nutrition";
import { ALLERGEN_LABEL, BUDGET_LABEL, DIET_LABEL, SLOT_LABEL } from "@/lib/labels";
import type { Allergen, DietPref, MealSlot, UserProfile } from "@/lib/types";

function proteinExamples(diet: DietPref, avoid: Allergen[]): string {
  const list = ["dal", "chana", "soya chunks"];
  if (!avoid.includes("dairy")) list.push("curd", "paneer");
  if (diet !== "veg") list.push("eggs");
  if (diet === "nonveg") list.push("chicken", "fish");
  return list.length > 1 ? `${list.slice(0, -1).join(", ")} or ${list[list.length - 1]}` : list[0];
}

function slotTiming(slot: MealSlot, index: number, total: number): string {
  if (slot === "breakfast") return "MORNING";
  if (slot === "lunch") return "MIDDAY";
  if (slot === "dinner") return "EVENING";
  return index === total - 1 && index >= 3 ? "POST-DINNER FUEL" : "AFTERNOON";
}

export default function DietView({ profile }: { profile: UserProfile }) {
  const [editing, setEditing] = useState(false);
  const [variant, setVariant] = useState(0);
  const [dayNo, setDayNo] = useState(1);

  const diet = profile.diet!;
  const budget = profile.budget!;
  const avoid = useMemo(() => profile.avoid ?? [], [profile.avoid]);

  const plan = useMemo(() => {
    const targets = computeTargets({
      age: profile.age,
      sex: profile.sex,
      heightCm: profile.heightCm,
      weightKg: profile.weightKg,
      goal: profile.goal,
      daysPerWeek: profile.daysPerWeek,
    });
    return generateDiet({ targets, diet, budget, avoid, variant }, foods, meals);
  }, [profile, diet, budget, avoid, variant]);

  if (editing) return <DietSetup profile={profile} onDone={() => setEditing(false)} />;

  const day = plan.days[dayNo - 1];
  const { targets } = plan;

  const macroKcalTotal = targets.proteinG * 4 + targets.carbsG * 4 + targets.fatG * 9 || 1;
  const pShare = Math.round(((targets.proteinG * 4) / macroKcalTotal) * 100);
  const cShare = Math.round(((targets.carbsG * 4) / macroKcalTotal) * 100);
  const fShare = Math.max(0, 100 - pShare - cShare);

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-8 sm:py-10">
      <div className="animate-rise">
        {/* Masthead + Quick Controls */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="kicker text-accent">7-Day Indian Kitchen Menu</p>
            <h1 className="mt-1 text-3xl font-black uppercase tracking-tight sm:text-4xl">Nutrition plan</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-ghost btn-sm" onClick={() => setVariant((v) => v + 1)}>
              <ShuffleIcon size={14} /> Shuffle menu
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>
              <SlidersIcon size={14} /> Preferences
            </button>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap gap-2">
          {[
            DIET_LABEL[diet],
            BUDGET_LABEL[budget],
            ...avoid.map((a) => `No ${ALLERGEN_LABEL[a].split(" (")[0].toLowerCase()}`),
          ].map((c) => (
            <span key={c} className="tag">
              {c}
            </span>
          ))}
        </div>

        {/* Adult Macro Ledger vs Teen-Safe Plate Protocol */}
        {targets.showNumbers ? (
          <div className="card mt-5 overflow-hidden">
            <dl className="grid grid-cols-2 divide-x divide-y divide-line sm:grid-cols-4 sm:divide-y-0">
              {[
                { label: "Daily Target", value: `${targets.kcal}`, unit: "kcal" },
                { label: "Protein", value: `${targets.proteinG}g`, unit: `${pShare}%` },
                { label: "Carbs", value: `${targets.carbsG}g`, unit: `${cShare}%` },
                { label: "Fats", value: `${targets.fatG}g`, unit: `${fShare}%` },
              ].map((s) => (
                <div key={s.label} className="px-4 py-3.5">
                  <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted">{s.label}</dt>
                  <dd className="mt-1 flex items-baseline gap-1.5">
                    <span className="font-display text-2xl font-black tracking-tight">{s.value}</span>
                    <span className="font-mono text-xs text-muted">{s.unit}</span>
                  </dd>
                </div>
              ))}
            </dl>
            {/* Visual Macro Split Bar */}
            <div className="border-t border-line bg-surface-2/60 px-4 py-2.5">
              <div className="flex h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
                <div className="bg-primary" style={{ width: `${pShare}%` }} />
                <div className="bg-forest" style={{ width: `${cShare}%` }} />
                <div className="bg-amber" style={{ width: `${fShare}%` }} />
              </div>
              <div className="mt-1.5 flex flex-wrap gap-4 font-mono text-[10px] font-bold uppercase tracking-wider text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-primary" /> Protein {pShare}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-forest" /> Carbs {cShare}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber" /> Fats {fShare}%
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="card mt-5 border-forest/35 bg-forest-soft/50 p-5">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-forest">
              <ShieldIcon size={17} /> Fuel Well — Teen Growth Protocol
            </p>
            <ul className="mt-2.5 grid gap-2 text-sm text-foreground sm:grid-cols-2">
              <li className="rounded-lg bg-surface/80 px-3 py-2">• Eat 3 full meals + 1 snack daily. Never skip meals.</li>
              <li className="rounded-lg bg-surface/80 px-3 py-2">• Fill half your plate with sabzi, dal, and fresh salad.</li>
              <li className="rounded-lg bg-surface/80 px-3 py-2">
                • Anchor every meal with protein: {proteinExamples(diet, avoid)}.
              </li>
              <li className="rounded-lg bg-surface/80 px-3 py-2">• Keep water within reach before and after training.</li>
            </ul>
          </div>
        )}

        {/* Kitchen Notes */}
        <div className="card mt-5 p-4">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
            <span className="text-accent"><InfoIcon size={16} /></span> Kitchen Notes
          </p>
          <ul className="mt-2 space-y-1 text-sm text-muted">
            {plan.notes.map((n) => (
              <li key={n} className="flex gap-2 leading-snug">
                <span className="font-mono text-accent">·</span>
                <span>{n}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* 7-Day Segmented Switcher */}
      <div
        className="mt-8 grid grid-cols-7 gap-1.5"
        role="tablist"
        aria-label="Day of the week"
      >
        {plan.days.map((d) => {
          const active = dayNo === d.day;
          return (
            <button
              key={d.day}
              role="tab"
              aria-selected={active}
              onClick={() => setDayNo(d.day)}
              className={[
                "rounded-xl border-[1.5px] px-1 py-2.5 text-center transition cursor-pointer",
                active
                  ? "border-primary bg-primary text-on-primary"
                  : "border-line bg-surface text-foreground hover:border-line-strong",
              ].join(" ")}
            >
              <span className="block font-display text-sm font-extrabold">D{d.day}</span>
              <span className={["block font-mono text-[10px]", active ? "opacity-90" : "text-muted"].join(" ")}>
                ₹{d.cost}
              </span>
            </button>
          );
        })}
      </div>

      {/* Daily Menu Sheet */}
      <div key={`${dayNo}-${variant}`} className="mt-5 space-y-3.5 animate-rise">
        {day.meals.map((meal, i) => (
          <section key={`${meal.comboId}-${i}`} className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
              <div className="flex items-center gap-2">
                <span className="rounded bg-foreground px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-background">
                  {SLOT_LABEL[meal.slot]}
                </span>
                <span className="font-mono text-[11px] text-muted">
                  {slotTiming(meal.slot, i, day.meals.length)}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs font-semibold">
                <span className="text-muted">~₹{meal.cost}</span>
                {targets.showNumbers && (
                  <>
                    <span className="text-line">·</span>
                    <span className="text-muted">{meal.kcal} kcal</span>
                    <span className="rounded bg-forest-soft px-2 py-0.5 font-bold text-forest">
                      {meal.protein}g P
                    </span>
                  </>
                )}
              </div>
            </div>

            <h2 className="mt-3 font-display text-lg font-extrabold leading-snug">{meal.name}</h2>
            <ul className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
              {meal.items.map((item) => (
                <li
                  key={item.foodId}
                  className="flex items-center gap-2 rounded-lg bg-surface-2/65 px-3 py-1.5 text-sm font-medium text-foreground"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  {item.label}
                </li>
              ))}
            </ul>
          </section>
        ))}

        {/* Day Total Ledger */}
        <div className="card-ink flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
          <div>
            <p className="kicker text-surface-ink-muted">Day {day.day} Summary</p>
            <p className="mt-0.5 font-display text-lg font-extrabold">Estimated market cost: ~₹{day.cost}</p>
          </div>
          {targets.showNumbers && (
            <div className="font-mono text-xs font-bold text-amber-300">
              {day.kcal} KCAL · {day.protein}G PROTEIN
            </div>
          )}
        </div>
      </div>

      <p className="mt-5 font-mono text-xs text-muted">
        WEEKLY AVG: ~₹{plan.avgCost}/DAY (BUDGET CAP: ₹{plan.budgetCap}/DAY)
      </p>
    </div>
  );
}
