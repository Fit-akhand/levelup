"use client";

import { useState } from "react";
import { CheckIcon, SparkleIcon } from "./Icons";
import { PLANS, FREE_FEATURES, PLUS_FEATURES, formatRupees, type PlanId } from "@/lib/payments/plans";
import { verifyToken } from "@/lib/payments/token";
import { publicKey, saveToken, useCouponUsed, useEntitlement } from "@/lib/entitlement";
import RedeemCoupon from "./RedeemCoupon";

interface RazorpayResult {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open(): void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

const ERRORS: Record<string, string> = {
  payments_not_configured: "Payments are not enabled yet. Please check back soon.",
  gateway_error: "Could not reach the payment gateway. You have not been charged.",
  invalid_payment: "Could not verify payment. If charged, your bank or Razorpay will refund automatically.",
};

export default function Pricing() {
  const { status, entitlement, token } = useEntitlement();
  const couponUsed = useCouponUsed();
  const [planId, setPlanId] = useState<PlanId>("plus_quarter");
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);

  const plan = PLANS.find((p) => p.id === planId)!;

  async function verifyAndSave(orderId: string, paymentId: string, signature: string, testMode: boolean) {
    const res = await fetch("/api/payments/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, paymentId, signature }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(ERRORS[data.error] ?? "Something went wrong. You have not been charged.");
    if (!saveToken(data.token)) {
      throw new Error("Payment verified, but browser storage blocked saving your pass. Copy your code below.");
    }
    setMessage({
      kind: "ok",
      text: testMode
        ? "Test mode: Level Up Plus activated (no real charge)."
        : "Payment verified. Level Up Plus is now active!",
    });
  }

  async function pay() {
    setMessage(null);
    setBusy(true);
    try {
      const res = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const order = await res.json();
      if (!res.ok) throw new Error(ERRORS[order.error] ?? "Something went wrong. You have not been charged.");

      if (order.mode === "mock") {
        await verifyAndSave(order.orderId, "pay_mock_" + Date.now().toString(36), "mock", true);
        return;
      }

      if (!(await loadRazorpayScript()) || !window.Razorpay) {
        throw new Error("Could not open payment window. Check your connection and try again.");
      }
      await new Promise<void>((resolve, reject) => {
        const checkout = new window.Razorpay!({
          key: order.keyId,
          amount: order.amount,
          currency: order.currency,
          order_id: order.orderId,
          name: "Level Up",
          description: `Level Up Plus: ${order.planName}`,
          theme: { color: "#c9380e" },
          handler: (r: RazorpayResult) => {
            verifyAndSave(r.razorpay_order_id, r.razorpay_payment_id, r.razorpay_signature, false).then(
              resolve,
              reject,
            );
          },
          modal: { ondismiss: () => resolve() },
        });
        checkout.open();
      });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Something went wrong." });
    } finally {
      setBusy(false);
    }
  }

  async function restore() {
    setMessage(null);
    const key = publicKey();
    const clean = code.trim();
    if (!key || !clean || !(await verifyToken(clean, key))) {
      return setMessage({ kind: "error", text: "Invalid or expired restore code." });
    }
    saveToken(clean);
    setCode("");
    setMessage({ kind: "ok", text: "Pass restored! Level Up Plus is active." });
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(token ?? "");
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* manual copy fallback */
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-8 sm:py-10">
      <div className="animate-rise">
        <p className="kicker text-accent">Membership Pass</p>
        <h1 className="mt-1 flex items-center gap-2.5 text-3xl font-black uppercase tracking-tight sm:text-4xl">
          Level Up <span className="text-accent">Plus</span>
          <span className="text-amber"><SparkleIcon size={26} /></span>
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Adaptive workouts stay free forever. Plus unlocks personalized 7-day Indian meal plans calibrated to your
          kitchen and budget—for less than a daily chai.
        </p>
      </div>

      {status === "plus" && entitlement && (
        <section className="card mt-6 border-forest/50 bg-forest-soft/45 p-5" aria-label="Your Plus pass">
          <p className="font-display text-lg font-extrabold text-forest">
            Active Pass: Level Up Plus{entitlement.planId === "coupon" ? " (30-Day Voucher)" : ""}
          </p>
          <p className="font-mono text-xs text-foreground">
            VALID THROUGH{" "}
            {new Date(entitlement.expiresAt)
              .toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
              .toUpperCase()}
          </p>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-bold text-foreground">Backup restore code (save a copy)</summary>
            <p className="mt-1.5 text-xs text-muted">
              Your pass lives locally on this device. Save this token to restore Plus if you clear browser data or
              switch devices.
            </p>
            <textarea
              readOnly
              value={token ?? ""}
              rows={3}
              className="input-field mt-2 font-mono text-xs"
            />
            <button className="btn btn-ghost btn-sm mt-2" onClick={copyCode}>
              {copied ? "Copied to clipboard" : "Copy restore token"}
            </button>
          </details>
        </section>
      )}

      {status === "free" && couponUsed === null && (
        <section className="card mt-6 p-5" aria-label="Coupon">
          <p className="kicker text-accent">Starter Voucher</p>
          <h2 className="mt-0.5 font-display text-lg font-extrabold">Have a free-month coupon?</h2>
          <p className="mb-3 mt-0.5 text-xs text-muted">Enter your code to unlock 30 days of Plus nutrition plans.</p>
          <RedeemCoupon />
        </section>
      )}

      {/* Tier Comparison */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <section className="card p-5">
          <p className="kicker text-muted">Core Training</p>
          <h2 className="mt-1 font-display text-xl font-black uppercase">Free Forever</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2.5">
                <span className="mt-0.5 shrink-0 text-foreground"><CheckIcon size={16} /></span>
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card-ink p-5">
          <p className="kicker text-amber-300">Training + Nutrition</p>
          <h2 className="mt-1 font-display text-xl font-black uppercase text-surface-ink-fg">Level Up Plus</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-surface-ink-fg">
            {PLUS_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2.5">
                <span className="mt-0.5 shrink-0 text-emerald-400"><CheckIcon size={16} /></span>
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Pass Selector */}
      <h2 className="mt-8 text-xl font-black uppercase tracking-tight">
        {status === "plus" ? "Extend your pass" : "Select pass duration"}
      </h2>
      <div role="radiogroup" aria-label="Choose a pass" className="mt-3 space-y-2.5">
        {PLANS.map((p) => {
          const selected = p.id === planId;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setPlanId(p.id)}
              className={[
                "flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border-[1.5px] px-4 py-3.5 text-left transition active:scale-[0.995]",
                selected
                  ? "border-primary bg-primary-soft/70 shadow-[inset_0_0_0_1px_var(--primary)]"
                  : "border-line bg-surface hover:border-line-strong",
              ].join(" ")}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-base font-extrabold">{p.name}</span>
                  {p.id === "plus_year" && (
                    <span className="rounded bg-primary px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-on-primary">
                      Best Value
                    </span>
                  )}
                </div>
                <span className="mt-0.5 block font-mono text-xs text-muted">
                  ~₹{((p.pricePaise / 100 / p.days) * 30).toFixed(0)} / month · One-time pass
                </span>
              </div>
              <span className="font-mono text-xl font-extrabold">{formatRupees(p.pricePaise)}</span>
            </button>
          );
        })}
      </div>

      <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface p-3.5 text-sm">
        <input
          type="checkbox"
          checked={adult}
          onChange={(e) => setAdult(e.target.checked)}
          className="mt-0.5 h-5 w-5 accent-[var(--primary)]"
        />
        <span>
          I confirm I am <strong>18 or older</strong>, or a <strong>parent/guardian</strong> purchasing on behalf of a
          teen athlete.
        </span>
      </label>

      <button className="btn btn-primary mt-4 w-full py-3.5 text-base" disabled={!adult || busy} onClick={pay}>
        {busy ? "Connecting to payment gateway…" : `Checkout · ${formatRupees(plan.pricePaise)}`}
      </button>

      {message && (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={[
            "mt-4 rounded-xl px-4 py-3 text-xs font-semibold",
            message.kind === "ok"
              ? "bg-forest-soft text-forest"
              : "bg-red-500/10 text-red-700 dark:text-red-300",
          ].join(" ")}
        >
          {message.text}
        </p>
      )}

      <ul className="mt-5 space-y-1 text-xs text-muted">
        <li>• Non-recurring pass: expires automatically with zero surprise renewals.</li>
        <li>• Checkout handled via Razorpay (UPI, cards, net banking). Card/UPI credentials never touch our servers.</li>
      </ul>

      <details className="card mt-6 p-4 text-sm">
        <summary className="cursor-pointer font-bold">Already purchased? Restore with backup code</summary>
        <div className="mt-3 flex gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Paste restore token"
            aria-label="Restore code"
            className="input-field min-w-0 flex-1 py-2 font-mono text-xs"
          />
          <button className="btn btn-ink btn-sm px-4" onClick={restore}>
            Restore
          </button>
        </div>
      </details>
    </div>
  );
}
