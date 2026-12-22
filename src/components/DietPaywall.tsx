import Link from "next/link";
import { ArrowRightIcon, CheckIcon, LockIcon } from "./Icons";
import { PLANS, PLUS_FEATURES, formatRupees } from "@/lib/payments/plans";

export default function DietPaywall({ teen }: { teen: boolean }) {
  const cheapest = PLANS[0];
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-5 py-12 animate-rise">
      <div className="card overflow-hidden">
        <div className="border-b border-line bg-surface-ink p-6 text-surface-ink-fg">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-amber-300">
            <LockIcon size={22} />
          </span>
          <p className="kicker mt-4 text-amber-300">Level Up Plus Feature</p>
          <h1 className="mt-1 text-2xl font-black uppercase tracking-tight sm:text-3xl">
            7-Day Indian Meal Blueprints
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-surface-ink-muted">
            Your adaptive workout engine stays free forever. Plus adds practical daily Indian meals calibrated to your
            protein needs, kitchen preference, and rupee budget.
          </p>
        </div>

        <div className="p-6">
          <ul className="space-y-2.5 text-sm">
            {PLUS_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2.5">
                <span className="mt-0.5 shrink-0 text-forest">
                  <CheckIcon size={16} />
                </span>
                <span>{f}</span>
              </li>
            ))}
          </ul>

          <Link href="/pricing" className="btn btn-primary mt-6 w-full">
            Unlock Plus from {formatRupees(cheapest.pricePaise)} <ArrowRightIcon size={17} />
          </Link>

          {teen && (
            <p className="mt-3 text-center text-xs text-muted">
              Under 18? Please ask a parent or guardian to purchase the pass for you.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
