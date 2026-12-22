"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRightIcon } from "./Icons";
import { isTeen } from "@/lib/engine/rules";
import { readProfile, useProfile } from "@/lib/storage";
import { askForCode, signIn, signOut, syncNow, useSyncStatus, type AuthError, type SyncStatus } from "@/lib/sync/account";
import { useSyncMeta } from "@/lib/sync/meta";

const ERRORS: Record<AuthError, string> = {
  offline: "No connection. Check your internet and try again.",
  slow_down: "Too many tries. Wait a minute, then try again.",
  wrong_code: "That code is wrong or has expired. Check it, or ask for a new one.",
  failed: "Something went wrong on our side. Your progress on this device is safe. Please try again.",
};

const STATUS: Record<SyncStatus, string> = {
  idle: "Your progress is saved automatically.",
  saving: "Saving…",
  saved: "Everything is saved to your account.",
  offline: "No connection. Your progress is safe on this device and will be saved when you are back online.",
  signed_out: "Please sign in again.",
  adults_only: "Accounts are for ages 18 and above. Your progress stays on this device.",
  failed: "Could not save right now. Your progress is safe on this device. We will try again.",
};

export default function Account() {
  const profile = useProfile();
  const meta = useSyncMeta();
  if (profile === undefined || meta === undefined) {
    return <div className="p-10 text-center font-mono text-sm text-muted">LOADING…</div>;
  }
  return (
    <div className="mx-auto w-full max-w-md animate-rise px-5 py-8 sm:py-12">
      <p className="kicker text-accent">Account</p>
      {meta?.signedIn ? (
        <SignedIn email={meta.email ?? ""} />
      ) : profile && isTeen(profile.age) ? (
        <TeenNote />
      ) : (
        <SignIn knownAdult={!!profile} lastEmail={meta?.email ?? ""} />
      )}
    </div>
  );
}

const Title = ({ children }: { children: string }) => (
  <h1 className="mt-1 text-3xl font-black uppercase tracking-tight">{children}</h1>
);

function TeenNote() {
  return (
    <>
      <Title>You don’t need one</Title>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        Accounts are for ages 18 and above. Everything in Level Up works without one, and your progress stays private on
        this device.
      </p>
      <Link href="/plan" className="btn btn-primary mt-6">
        Back to training plan
      </Link>
    </>
  );
}

function SignIn({ knownAdult, lastEmail }: { knownAdult: boolean; lastEmail: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(lastEmail);
  const [adult, setAdult] = useState(knownAdult);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setMessage(null);
    const error = await askForCode(email.trim());
    setBusy(false);
    if (error) return setMessage(ERRORS[error]);
    setCode("");
    setSent(true);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!sent) {
      if (!adult) return setMessage("Please confirm that you are 18 or older.");
      return send();
    }
    setBusy(true);
    setMessage(null);
    const error = await signIn(email.trim(), code, () =>
      window.confirm(
        "This device still has progress from another account. Remove it from this device and use yours? Anything not yet saved to the other account will be lost.",
      ),
    );
    setBusy(false);
    if (error === "cancelled") {
      setSent(false);
      return setMessage("You were not signed in. Nothing on this device changed.");
    }
    if (error) return setMessage(ERRORS[error]);
    if (readProfile()) router.push("/plan");
  }

  return (
    <>
      <Title>{sent ? "Enter your code" : "Save your progress"}</Title>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        {sent
          ? `We sent a 6-digit code to ${email.trim()}. It works for 10 minutes. If you don’t see it, check your spam folder.`
          : "Get your plan, workouts and XP back if you lose or change your phone. It’s optional: the app works without an account."}
      </p>

      <form onSubmit={submit} className="card mt-6 space-y-4 p-5">
        {sent ? (
          <label className="block">
            <span className="text-sm font-bold">6-digit code</span>
            <input
              key="code"
              className="input-field mt-1.5 w-full font-mono text-2xl tracking-[0.3em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              required
              pattern="\d{6}"
              maxLength={6}
              title="6 digits"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
          </label>
        ) : (
          <>
            <label className="block">
              <span className="text-sm font-bold">Email</span>
              <input
                key="email"
                className="input-field mt-1.5 w-full"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            {!knownAdult && (
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5 h-5 w-5 accent-[var(--primary)]"
                  checked={adult}
                  onChange={(e) => setAdult(e.target.checked)}
                />
                I am 18 or older
              </label>
            )}
          </>
        )}

        {message && (
          <p role="alert" className="text-sm font-semibold text-accent">
            {message}
          </p>
        )}

        <button type="submit" className="btn btn-primary w-full" disabled={busy}>
          {busy ? "One moment…" : sent ? "Sign in" : "Email me a code"} {!busy && <ArrowRightIcon size={17} />}
        </button>

        {sent && (
          <div className="flex justify-between gap-3">
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => { setSent(false); setMessage(null); }}>
              Change email
            </button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={send}>
              Send a new code
            </button>
          </div>
        )}
      </form>

      {!sent && (
        <p className="mt-4 text-xs leading-relaxed text-muted">
          What we store: your email, and your profile (age, height, weight, goal, food choices), workouts, XP and body
          weight log. If your account already has a plan, it replaces the one on this device. Workouts from both are kept.
        </p>
      )}
    </>
  );
}

function SignedIn({ email }: { email: string }) {
  const status = useSyncStatus();
  const hasPlan = !!useProfile();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function leave() {
    setBusy(true);
    setMessage(null);
    const result = await syncNow();
    const unsaved = result === "failed" || result === "offline";
    if (unsaved && !window.confirm("Your newest progress is not saved to your account yet. Sign out anyway? It stays on this device.")) {
      return setBusy(false);
    }
    if (!(await signOut())) setMessage("Could not sign out without a connection. Try again when you are online.");
    setBusy(false);
  }

  return (
    <>
      <Title>You’re signed in</Title>
      <div className="card mt-6 p-5">
        <p className="break-all font-bold">{email}</p>
        <p role="status" className="mt-1 text-sm text-muted">
          {STATUS[status]}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className="btn btn-ghost btn-sm" disabled={status === "saving"} onClick={() => void syncNow()}>
            Save now
          </button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={leave}>
            Sign out
          </button>
        </div>
        {message && (
          <p role="alert" className="mt-4 text-sm font-semibold text-accent">
            {message}
          </p>
        )}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted">
        On a new phone, sign in with the same email to get everything back. After signing out, your progress stays on this
        device.
      </p>
      <Link href={hasPlan ? "/plan" : "/onboarding"} className="btn btn-primary mt-6 w-full">
        {hasPlan ? "Back to training plan" : "Build my program"}
      </Link>
    </>
  );
}
