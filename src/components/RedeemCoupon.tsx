"use client";

import { useState } from "react";
import { markCouponUsed, saveToken } from "@/lib/entitlement";

const ERRORS: Record<string, string> = {
  invalid_coupon: "That coupon code is not valid.",
  coupons_not_available: "Coupons are not available right now. Please try again later.",
  bad_request: "Enter a coupon code first.",
};

export default function RedeemCoupon() {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function redeem(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (!code.trim()) return setMessage({ kind: "error", text: ERRORS.bad_request });
    setBusy(true);
    try {
      const res = await fetch("/api/coupons/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) {
        return setMessage({ kind: "error", text: ERRORS[data.error] ?? "Something went wrong. Please try again." });
      }
      if (!saveToken(data.token)) {
        return setMessage({ kind: "error", text: "Browser storage is blocked, so your pass could not be saved." });
      }
      markCouponUsed(code.trim().toUpperCase());
      setMessage({
        kind: "ok",
        text: `Pass activated! Level Up Plus is unlocked until ${new Date(data.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}.`,
      });
      setCode("");
    } catch {
      setMessage({ kind: "error", text: "Could not reach the server. Check your internet connection." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={redeem}>
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="ENTER PASS CODE"
          aria-label="Coupon code"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          className="input-field min-w-0 flex-1 py-2.5 font-mono text-sm font-bold uppercase tracking-wider placeholder:font-sans placeholder:normal-case placeholder:tracking-normal"
        />
        <button type="submit" className="btn btn-ink btn-sm shrink-0 px-5" disabled={busy}>
          {busy ? "..." : "Redeem"}
        </button>
      </div>
      {message && (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={[
            "mt-3 rounded-lg px-3.5 py-2.5 text-xs font-semibold",
            message.kind === "ok"
              ? "bg-forest-soft text-forest"
              : "bg-red-500/10 text-red-700 dark:text-red-300",
          ].join(" ")}
        >
          {message.text}
        </p>
      )}
    </form>
  );
}
