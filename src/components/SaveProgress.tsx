"use client";
// A quiet invitation to create an account. Never shown to under-18s or to people who are signed in.
import Link from "next/link";
import { isTeen } from "@/lib/engine/rules";
import { accountsEnabled } from "@/lib/features";
import { useProfile } from "@/lib/storage";
import { useSyncMeta } from "@/lib/sync/meta";

export default function SaveProgress() {
  const profile = useProfile();
  const meta = useSyncMeta();
  if (!accountsEnabled() || !profile || isTeen(profile.age) || !meta || meta.signedIn) return null;
  return (
    <aside className="card mt-6 flex items-center justify-between gap-4 p-4 text-left">
      <div>
        <p className="text-sm font-bold">Save your progress</p>
        <p className="mt-0.5 text-xs leading-snug text-muted">It’s only on this device. Keep it if you change phones.</p>
      </div>
      <Link href="/account" className="btn btn-ghost btn-sm shrink-0">
        Save it
      </Link>
    </aside>
  );
}
