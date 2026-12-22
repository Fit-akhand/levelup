"use client";

import { useEffect, useMemo, useState } from "react";
import ExerciseDemo from "@/components/ExerciseDemo";
import { SearchIcon, XIcon } from "@/components/Icons";
import { library } from "@/data/library";
import { demoFor } from "@/lib/demo/exerciseDemos";
import { LEVEL_LABEL, PLACE_LABEL } from "@/lib/labels";
import type { Exercise, Level, Place } from "@/lib/types";

type PlaceFilter = Place | "all";
type LevelFilter = Level | "all";

const chip = (active: boolean) =>
  [
    "rounded-lg border-[1.5px] px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition cursor-pointer",
    active
      ? "border-foreground bg-foreground text-background"
      : "border-line bg-surface text-muted hover:border-line-strong hover:text-foreground",
  ].join(" ");

export default function LibraryPage() {
  const [place, setPlace] = useState<PlaceFilter>("all");
  const [level, setLevel] = useState<LevelFilter>("all");
  const [onlyDemos, setOnlyDemos] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Exercise | null>(null);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return library.filter(
      (e) =>
        (place === "all" || e.places.includes(place)) &&
        (level === "all" || e.level === level) &&
        (!onlyDemos || demoFor(e.id)) &&
        (!q ||
          e.name.toLowerCase().includes(q) ||
          e.muscles.some((m) => m.toLowerCase().includes(q)) ||
          e.pattern.toLowerCase().includes(q)),
    );
  }, [place, level, onlyDemos, query]);

  const withDemo = useMemo(() => library.filter((e) => demoFor(e.id)).length, []);

  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-8 sm:py-10">
      {/* Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker text-accent">Biomechanical Reference</p>
          <h1 className="mt-1 text-3xl font-black uppercase tracking-tight sm:text-4xl">Movement index</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            {library.length} coach-structured movements ({withDemo} with animated SVG mechanics). Select any card for
            execution cues, target muscles, and form tips.
          </p>
        </div>
        <span className="rounded-lg border border-line bg-surface px-3 py-1.5 font-mono text-xs font-bold text-foreground">
          {shown.length} / {library.length} SHOWN
        </span>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="card mt-6 p-4">
        <div className="relative">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">
            <SearchIcon size={18} />
          </span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by movement name, muscle (e.g. chest, glutes), or pattern…"
            aria-label="Search exercises"
            className="input-field pl-10 pr-10 text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-foreground"
            >
              <XIcon size={16} />
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Place">
            {(["all", "gym", "home", "yoga"] as PlaceFilter[]).map((p) => (
              <button key={p} className={chip(place === p)} onClick={() => setPlace(p)}>
                {p === "all" ? "All Spaces" : PLACE_LABEL[p]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Level">
            {(["all", "beginner", "intermediate"] as LevelFilter[]).map((l) => (
              <button key={l} className={chip(level === l)} onClick={() => setLevel(l)}>
                {l === "all" ? "All Levels" : LEVEL_LABEL[l]}
              </button>
            ))}
            <button className={chip(onlyDemos)} onClick={() => setOnlyDemos((v) => !v)} aria-pressed={onlyDemos}>
              Animated Only
            </button>
          </div>
        </div>
      </div>

      {/* Movement Grid */}
      {shown.length === 0 ? (
        <div className="card mt-6 p-10 text-center">
          <p className="font-display text-lg font-extrabold">No movements match those filters</p>
          <p className="mt-1 text-sm text-muted">Try clearing your search or switching back to All Spaces.</p>
          <button
            type="button"
            className="btn btn-ghost btn-sm mt-4"
            onClick={() => {
              setPlace("all");
              setLevel("all");
              setOnlyDemos(false);
              setQuery("");
            }}
          >
            Reset all filters
          </button>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((e) => {
            const hasDemo = Boolean(demoFor(e.id));
            return (
              <li key={e.id}>
                <button
                  type="button"
                  aria-label={`${e.name} — ${LEVEL_LABEL[e.level]}, ${e.places.map((p) => PLACE_LABEL[p]).join(", ")}`}
                  onClick={() => setSelected(e)}
                  className="card group flex h-full w-full cursor-pointer flex-col justify-between p-3.5 text-left transition hover:border-line-strong"
                >
                  <div>
                    {hasDemo ? (
                      <ExerciseDemo exerciseId={e.id} name={e.name} caption={false} />
                    ) : (
                      <div className="editorial-grid flex aspect-[160/130] flex-col items-center justify-center rounded-xl border border-line bg-surface-2 px-4 text-center">
                        <span className="rounded bg-surface px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-accent">
                          {e.pattern} · {e.role}
                        </span>
                        <span className="mt-2 font-mono text-xs font-semibold text-muted">
                          {e.instructions.length} Coaching Steps →
                        </span>
                      </div>
                    )}

                    <div className="mt-3 flex items-start justify-between gap-2">
                      <h2 className="font-display text-base font-extrabold leading-snug group-hover:text-accent">
                        {e.name}
                      </h2>
                      <span className="shrink-0 rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-muted">
                        {LEVEL_LABEL[e.level]}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between border-t border-line/70 pt-2 text-xs text-muted">
                    <span className="truncate">{e.muscles.slice(0, 3).join(", ")}</span>
                    <span className="shrink-0 font-mono text-[11px] font-bold text-foreground">
                      {e.places.map((p) => PLACE_LABEL[p]).join("/")}
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Interactive Movement Detail Drawer / Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="movement-modal-title"
          onClick={() => setSelected(null)}
        >
          <div
            className="card max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-b-none rounded-t-2xl p-5 sm:rounded-2xl sm:p-6 animate-rise"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
              <div>
                <p className="kicker text-accent">
                  {selected.pattern} · {selected.role} · {LEVEL_LABEL[selected.level]}
                </p>
                <h2 id="movement-modal-title" className="mt-1 text-2xl font-black uppercase tracking-tight">
                  {selected.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close movement details"
                className="btn btn-ghost btn-sm !px-2.5"
              >
                <XIcon size={18} />
              </button>
            </div>

            <div className="mt-4 grid gap-5 sm:grid-cols-12 sm:items-start">
              {demoFor(selected.id) && (
                <div className="mx-auto w-full max-w-[220px] sm:col-span-5">
                  <ExerciseDemo exerciseId={selected.id} name={selected.name} />
                </div>
              )}
              <div className={demoFor(selected.id) ? "sm:col-span-7" : "sm:col-span-12"}>
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-muted">
                  Step-By-Step Execution
                </p>
                <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm text-foreground marker:font-mono marker:text-xs marker:font-bold marker:text-accent">
                  {selected.instructions.map((step) => (
                    <li key={step} className="leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {selected.tips.length > 0 && (
              <div className="mt-4 rounded-xl border border-amber/30 bg-amber-soft p-3.5 text-xs">
                <p className="font-bold uppercase tracking-wider text-amber">Coach Cues</p>
                <ul className="mt-1 space-y-1 text-foreground">
                  {selected.tips.map((tip) => (
                    <li key={tip}>• {tip}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
              {selected.places.map((p) => (
                <span key={p} className="tag">
                  {PLACE_LABEL[p]}
                </span>
              ))}
              <span className="tag">Muscles: {selected.muscles.join(", ")}</span>
              <span className="tag">
                Gear: {selected.equipment.join(", ") === "none" ? "Bodyweight" : selected.equipment.join(", ")}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
