import Link from "next/link";
import ExerciseDemo from "@/components/ExerciseDemo";
import { ArrowRightIcon, CheckIcon, DumbbellIcon, FlameIcon, HomeIcon, ShieldIcon, YogaIcon } from "@/components/Icons";

const DISCIPLINES = [
  {
    code: "01",
    icon: <DumbbellIcon size={22} />,
    title: "Gym Floor",
    split: "Full-Body · Upper/Lower · Push-Pull-Legs",
    text: "Structured barbell, dumbbell, and cable progressions balanced across squat, hinge, push, and pull patterns.",
  },
  {
    code: "02",
    icon: <HomeIcon size={22} />,
    title: "Home Minimal",
    split: "Zero Gear · Chair & Backpack Load",
    text: "Calisthenics and tempo bodyweight sessions engineered for tight rooms—no gym membership required.",
  },
  {
    code: "03",
    icon: <YogaIcon size={22} />,
    title: "Yoga & Mobility",
    split: "Breath-Led Flows · Joint Resilience",
    text: "Timed holds, spinal decompression, and recovery sequences built for flexibility, posture, and exam-week calm.",
  },
];

const ENGINE_STEPS = [
  {
    step: "STEP 01",
    title: "Set your baseline in 60 seconds",
    text: "Age, training space, weekly schedule, and Indian food preferences—stored privately on your device.",
  },
  {
    step: "STEP 02",
    title: "Follow clear sets, timers, and stick-figure cues",
    text: "Every movement comes with step-by-step coaching, animated mechanics, rest countdowns, and instant exercise swaps.",
  },
  {
    step: "STEP 03",
    title: "Tell the coach how it felt—watch next week adapt",
    text: "Rate a movement 'too easy' or 'too hard' after your last set. Next session automatically adjusts reps or load.",
  },
];

const SPEC_METRICS = [
  { value: "3 Modes", label: "Gym, Home & Yoga" },
  { value: "₹150–400", label: "Daily Indian meal tiers" },
  { value: "100% Local", label: "Zero account required" },
  { value: "15+ Safe", label: "Teen-calibrated volume" },
];

export default function Home() {
  return (
    <main className="flex-1">
      {/* Editorial Asymmetric Hero */}
      <section className="relative overflow-hidden border-b border-line">
        <div aria-hidden className="editorial-grid pointer-events-none absolute inset-0 opacity-35" />
        <div className="relative mx-auto grid max-w-5xl gap-10 px-5 pb-14 pt-10 sm:pt-16 lg:grid-cols-12 lg:items-center lg:gap-8 lg:pb-20">
          {/* Left Editorial Column */}
          <div className="animate-rise lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-1">
              <span className="h-2 w-2 rounded-full bg-primary" />
              <span className="kicker text-foreground">Adaptive Training & Indian Meal System</span>
            </div>

            <h1 className="mt-5 text-4xl font-black uppercase leading-[0.98] tracking-tight sm:text-6xl">
              Built for real consistency.
              <span className="mt-1 block text-accent">Not random workouts.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              A no-nonsense training log and rule-based coach for gym, home, and yoga. Build a personalized weekly
              split in one minute, log every set, and earn XP as your plan adapts to your strength.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/onboarding" className="btn btn-primary px-7 text-base">
                Build my program <ArrowRightIcon size={18} />
              </Link>
              <Link href="/plan" className="btn btn-ghost px-6 text-base">
                Open my plan
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="text-forest"><CheckIcon size={15} /></span> Workouts free forever
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-forest"><CheckIcon size={15} /></span> Works offline
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-forest"><CheckIcon size={15} /></span> Veg, egg & non-veg meals
              </span>
            </div>
          </div>

          {/* Right Live Training Specimen Card */}
          <div className="animate-rise lg:col-span-5" style={{ animationDelay: "90ms" }}>
            <div className="card overflow-hidden shadow-sm">
              {/* Top Dossier Bar */}
              <div className="flex items-center justify-between border-b border-line bg-surface-ink px-4 py-3 text-surface-ink-fg">
                <div>
                  <p className="kicker text-surface-ink-muted">Session Specimen · Week 04</p>
                  <p className="font-display text-base font-extrabold">Day 1 — Full Body Foundation</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1 font-mono text-xs font-bold text-amber-300">
                  <FlameIcon size={14} /> 4 WK
                </span>
              </div>

              {/* Animated Movement Frame */}
              <div className="p-4">
                <div className="grid grid-cols-12 items-center gap-4">
                  <div className="col-span-5">
                    <ExerciseDemo exerciseId="push-up" name="Push-Up" caption={false} />
                  </div>
                  <div className="col-span-7 space-y-2">
                    <span className="kicker text-accent">Compound Push</span>
                    <h2 className="text-xl font-extrabold leading-tight">Standard Push-Up</h2>
                    <p className="font-mono text-xs font-semibold text-foreground">
                      3 SETS × 12 REPS · 60S REST
                    </p>
                    <p className="inline-flex items-center rounded-md bg-forest-soft px-2 py-0.5 text-xs font-bold text-forest">
                      ↑ +2 reps from last week
                    </p>
                  </div>
                </div>

                {/* Simulated Set Ledger */}
                <div className="mt-4 divide-y divide-line rounded-xl border border-line bg-surface-2/60 text-xs">
                  {[
                    { set: "SET 01", target: "12 reps · Bodyweight", done: true },
                    { set: "SET 02", target: "12 reps · Bodyweight", done: true },
                    { set: "SET 03", target: "12 reps · Up next", done: false },
                  ].map((row) => (
                    <div key={row.set} className="flex items-center justify-between px-3 py-2">
                      <span className="font-mono font-bold text-foreground">{row.set}</span>
                      <span className="font-medium text-muted">{row.target}</span>
                      {row.done ? (
                        <span className="inline-flex items-center gap-1 font-bold text-forest">
                          <CheckIcon size={14} /> Logged
                        </span>
                      ) : (
                        <span className="font-mono font-bold text-accent">ACTIVE</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Architectural Metric Ledger */}
        <div className="border-t border-line bg-surface">
          <dl className="mx-auto grid max-w-5xl grid-cols-2 divide-x divide-y divide-line sm:grid-cols-4 sm:divide-y-0">
            {SPEC_METRICS.map((m) => (
              <div key={m.label} className="px-5 py-4">
                <dd className="font-display text-xl font-black tracking-tight text-foreground sm:text-2xl">
                  {m.value}
                </dd>
                <dt className="mt-0.5 text-xs font-medium text-muted">{m.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Three Disciplines */}
      <section className="mx-auto max-w-5xl px-5 py-14 sm:py-18">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="kicker text-accent">Training Environments</p>
            <h2 className="mt-1 text-2xl font-black uppercase tracking-tight sm:text-3xl">
              Three spaces. One adaptive engine.
            </h2>
          </div>
          <Link href="/library" className="text-sm font-bold text-foreground underline decoration-primary decoration-2 underline-offset-4 hover:text-accent">
            Browse all movements →
          </Link>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          {DISCIPLINES.map((d) => (
            <article key={d.code} className="card flex flex-col justify-between p-5 transition hover:border-line-strong">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-muted">{d.code}</span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-2 text-foreground">
                    {d.icon}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-xl font-extrabold">{d.title}</h3>
                <p className="mt-1 font-mono text-[11px] font-semibold uppercase tracking-wide text-accent">
                  {d.split}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted">{d.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* How Progression Works */}
      <section className="border-y border-line bg-surface/70">
        <div className="mx-auto max-w-5xl px-5 py-14 sm:py-18">
          <p className="kicker text-accent">The Method</p>
          <h2 className="mt-1 text-2xl font-black uppercase tracking-tight sm:text-3xl">
            How your plan levels up with you
          </h2>

          <ol className="mt-8 grid gap-5 sm:grid-cols-3">
            {ENGINE_STEPS.map((s) => (
              <li key={s.step} className="card p-5">
                <span className="inline-block rounded-md bg-foreground px-2.5 py-1 font-mono text-xs font-bold text-background">
                  {s.step}
                </span>
                <h3 className="mt-4 font-display text-lg font-extrabold leading-snug">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Teen Safety & Local Privacy Callout */}
      <section className="mx-auto max-w-5xl px-5 py-14 sm:py-18">
        <div className="card-ink flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 text-amber-300">
              <ShieldIcon size={24} />
            </span>
            <div>
              <p className="kicker text-amber-300">Teen-Safe Standard & Private by Default</p>
              <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">
                Technique first. Zero calorie-shaming. On-device data.
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-surface-ink-muted">
                Athletes under 18 automatically receive recovery-capped volume, form-first progressions, and balanced
                plate habits without calorie deficit numbers or body-weight pressure. Your profile stays on your device.
              </p>
            </div>
          </div>

          <Link href="/onboarding" className="btn btn-primary shrink-0 px-7">
            Start setup <ArrowRightIcon size={18} />
          </Link>
        </div>
      </section>
    </main>
  );
}
