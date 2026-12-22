// Everything the training log saves on the device. Rules live in training.ts; this file only stores.
import { createLocalStore } from "./localStore";
import { updateProfile } from "./storage";
import {
  parseSessions,
  parseWeights,
  upsertWeight,
  type Feel,
  type SetLog,
  type TrainingSession,
  type WeightEntry,
} from "./training";
import type { Swaps } from "./engine/swap";

// ───────────── Finished workouts ─────────────
const sessions = createLocalStore<TrainingSession[]>("levelup.training.v1", parseSessions);
export const useSessions = sessions.useValue;
export const readSessions = () => sessions.read() ?? [];
export const addSession = (s: TrainingSession) => sessions.save([...readSessions(), s]);

// ───────────── Body weight (adults only, see BodyWeight.tsx) ─────────────
const weights = createLocalStore<WeightEntry[]>("levelup.weight.v1", parseWeights);
export const useWeights = weights.useValue;
export function logWeight(entry: WeightEntry): boolean {
  const next = upsertWeight(weights.read() ?? [], entry);
  if (!weights.save(next)) return false;
  updateProfile({ weightKg: next[next.length - 1].kg }); // meal targets use the latest weight
  return true;
}

export function clearHistory(): void {
  sessions.clear();
  weights.clear();
}

// ───────────── Swapped exercises ─────────────
function parseSwaps(raw: string | null): Swaps {
  try {
    const v: unknown = JSON.parse(raw ?? "{}");
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter(([, to]) => typeof to === "string"));
  } catch {
    return {};
  }
}
const swaps = createLocalStore<Swaps>("levelup.swaps.v1", parseSwaps);
export const useSwaps = swaps.useValue;
export const clearSwaps = swaps.clear;
export function setSwap(from: string, to: string | null): boolean {
  const next = { ...(swaps.read() ?? {}) };
  if (to === null) delete next[from];
  else next[from] = to;
  return swaps.save(next);
}

// ───────────── The workout in progress ─────────────
// Phones often close a browser tab in the background. Saving after every set means nothing is lost.
export interface Draft {
  at: number;
  week: number;
  day: number;
  ids: string[]; // the exercises this draft belongs to
  exIdx: number;
  setNo: number;
  logs: SetLog[][];
  feels: (Feel | null)[];
}
const DRAFT_HOURS = 6;

function parseDraft(raw: string | null): Draft | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Draft;
    const ok =
      typeof d.at === "number" && typeof d.week === "number" && typeof d.day === "number" &&
      typeof d.exIdx === "number" && typeof d.setNo === "number" &&
      Array.isArray(d.ids) && Array.isArray(d.logs) && Array.isArray(d.feels) &&
      d.logs.length === d.ids.length && d.feels.length === d.ids.length &&
      d.logs.every((l) => Array.isArray(l) && l.every((s) => s && typeof s.reps === "number"));
    return ok ? d : null;
  } catch {
    return null;
  }
}
const draft = createLocalStore<Draft>("levelup.draft.v1", parseDraft);
export const saveDraft = draft.save;
export const clearDraft = draft.clear;
export function readDraft(week: number, day: number, ids: string[]): Draft | null {
  const d = draft.read();
  if (!d || d.week !== week || d.day !== day || d.ids.join() !== ids.join()) return null;
  return Date.now() - d.at < DRAFT_HOURS * 3_600_000 ? d : null;
}
