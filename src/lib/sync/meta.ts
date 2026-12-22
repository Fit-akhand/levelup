// Notes the sync needs on this device: whose data this is, and when each part last changed.
import { createLocalStore } from "../localStore";

export interface SyncStamps {
  profileAt: number;
  swapsAt: number;
  planResetAt: number; // "Reconfigure program": XP earned before this is gone
  historyResetAt: number; // "Clear history": workouts and weights before this are gone
}

export interface SyncMeta extends SyncStamps {
  userId?: string; // the account this device's data belongs to. Kept after signing out, see account.ts
  email?: string;
  signedIn: boolean;
  joined: boolean; // the first sync with this account has finished
}

const EMPTY: SyncMeta = {
  profileAt: 0, swapsAt: 0, planResetAt: 0, historyResetAt: 0, signedIn: false, joined: false,
};

function parseMeta(raw: string | null): SyncMeta {
  try {
    const m = JSON.parse(raw ?? "{}") as Partial<SyncMeta>;
    const time = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
    return {
      profileAt: time(m.profileAt),
      swapsAt: time(m.swapsAt),
      planResetAt: time(m.planResetAt),
      historyResetAt: time(m.historyResetAt),
      userId: typeof m.userId === "string" ? m.userId : undefined,
      email: typeof m.email === "string" ? m.email : undefined,
      signedIn: m.signedIn === true,
      joined: m.joined === true,
    };
  } catch {
    return EMPTY;
  }
}

const store = createLocalStore<SyncMeta>("levelup.sync.v1", parseMeta);
export const useSyncMeta = store.useValue;
export const readMeta = (): SyncMeta => store.read() ?? EMPTY;
export const updateMeta = (patch: Partial<SyncMeta>): boolean => store.save({ ...readMeta(), ...patch });

export function touch(part: keyof SyncStamps): void {
  updateMeta({ [part]: Date.now() });
}
