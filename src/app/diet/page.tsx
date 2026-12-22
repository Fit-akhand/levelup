"use client";

import Link from "next/link";
import DietPaywall from "@/components/DietPaywall";
import DietSetup from "@/components/DietSetup";
import DietView from "@/components/DietView";
import { ArrowRightIcon } from "@/components/Icons";
import { LogoMark } from "@/components/Logo";
import { useEntitlement } from "@/lib/entitlement";
import { paymentsEnabled } from "@/lib/features";
import { useProfile } from "@/lib/storage";

export default function DietPage() {
  const profile = useProfile();
  const { status } = useEntitlement();

  if (profile === undefined || (paymentsEnabled() && status === "loading")) {
    return <div className="p-10 text-center font-mono text-sm text-muted">LOADING NUTRITION…</div>;
  }

  if (profile === null) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
        <LogoMark size={52} />
        <p className="kicker text-accent">No Baseline Profile</p>
        <h1 className="text-3xl font-black uppercase tracking-tight">Set up your meal plan</h1>
        <p className="max-w-sm text-sm leading-relaxed text-muted">
          Complete the quick baseline setup so we can build your adaptive workouts and 7-day Indian meal plan.
        </p>
        <Link href="/onboarding" className="btn btn-primary mt-2 px-8">
          Start baseline setup <ArrowRightIcon size={17} />
        </Link>
      </main>
    );
  }

  if (paymentsEnabled() && status !== "plus") return <DietPaywall teen={profile.age < 18} />;

  if (!profile.diet || !profile.budget) return <DietSetup profile={profile} />;

  return <DietView profile={profile} />;
}
