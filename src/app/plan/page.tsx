"use client";

import Link from "next/link";
import PlanView from "@/components/PlanView";
import { LogoMark } from "@/components/Logo";
import { ArrowRightIcon } from "@/components/Icons";
import { useProfile } from "@/lib/storage";

export default function PlanPage() {
  const profile = useProfile();

  if (profile === undefined) {
    return (
      <div
        className="mx-auto w-full max-w-3xl animate-pulse space-y-4 px-5 py-8"
        aria-busy="true"
        aria-label="Loading your plan"
      >
        <div className="h-4 w-28 rounded bg-line" />
        <div className="h-9 w-56 rounded bg-line" />
        <div className="h-36 rounded-2xl bg-line" />
        <div className="grid grid-cols-3 gap-3">
          <div className="h-20 rounded-xl bg-line" />
          <div className="h-20 rounded-xl bg-line" />
          <div className="h-20 rounded-xl bg-line" />
        </div>
        <div className="h-56 rounded-2xl bg-line" />
      </div>
    );
  }

  if (profile === null) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
        <LogoMark size={52} />
        <p className="kicker text-accent">No Active Program</p>
        <h1 className="text-3xl font-black uppercase tracking-tight">Build your weekly split</h1>
        <p className="max-w-sm text-sm leading-relaxed text-muted">
          Complete a 60-second baseline check to generate your adaptive gym, home, or yoga training block.
        </p>
        <Link href="/onboarding" className="btn btn-primary mt-2 px-8">
          Start baseline setup <ArrowRightIcon size={17} />
        </Link>
      </main>
    );
  }

  return <PlanView profile={profile} />;
}
