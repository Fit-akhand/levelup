"use client";

import Link from "next/link";
import RedeemCoupon from "./RedeemCoupon";
import { SparkleIcon } from "./Icons";
import { paymentsEnabled } from "@/lib/features";
import { useCouponUsed, useEntitlement } from "@/lib/entitlement";

const fmtDate = (ms: number) =>
  new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

export default function WelcomeOffer() {
  const { status, entitlement } = useEntitlement();
  const used = useCouponUsed();

  if (!paymentsEnabled() || status === "loading" || used === undefined) return null;

  if (status === "plus" && entitlement?.planId === "coupon") {
    return (
      <section className="card border-forest/40 bg-forest-soft/50 p-4" aria-label="Free month active">
        <p className="flex items-center gap-2 text-sm font-bold text-forest">
          <SparkleIcon size={18} /> Level Up Plus Trial Active
        </p>
        <p className="mt-1 text-xs text-foreground">
          Indian meal plans unlocked through {fmtDate(entitlement.expiresAt)}.{" "}
          <Link href="/diet" className="font-bold text-forest underline underline-offset-4">
            Open meal plan →
          </Link>
        </p>
      </section>
    );
  }

  if (status !== "free" || used !== null) return null;

  return (
    <section className="card p-4" aria-label="Welcome offer">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="kicker text-accent">Starter Voucher</p>
          <p className="mt-0.5 text-sm font-bold text-foreground">
            Have a 30-day Plus coupon? Unlock custom Indian meal plans
          </p>
        </div>
        <Link href="/pricing" className="shrink-0 text-xs font-bold text-accent underline underline-offset-4">
          Details
        </Link>
      </div>
      <div className="mt-3">
        <RedeemCoupon />
      </div>
    </section>
  );
}
