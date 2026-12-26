import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { addEvent, cleanDetail, isSignInEvent, type SignInCode, type SignInEvent } from "./signInLog";

const KEY = "nyckel.signinlog";

export type SavedDiagnosis = { at: number; summary: string; cause: string; steps: string[] };
type State = { events: SignInEvent[]; summarisedAt: number; diagnosis: SavedDiagnosis | null };

const empty: State = { events: [], summarisedAt: 0, diagnosis: null };
let state: State = empty;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
  // The log holds nothing secret, so it lives in ordinary storage and can be read while the vault is locked.
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}

function isDiagnosis(value: unknown): value is SavedDiagnosis {
  if (!value || typeof value !== "object") return false;
  const d = value as Record<string, unknown>;
  return (
    typeof d.at === "number" &&
    typeof d.summary === "string" &&
    typeof d.cause === "string" &&
    Array.isArray(d.steps) &&
    d.steps.every((step) => typeof step === "string")
  );
}

/** Puts back the log from the last time the app ran. */
export async function loadSignInLog() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return;
    const saved = JSON.parse(raw) as Partial<State> | null;
    const events = Array.isArray(saved?.events) ? saved.events.filter(isSignInEvent) : [];
    // Failures noted before storage answered are kept on top.
    state = {
      events: [...state.events, ...events],
      summarisedAt: typeof saved?.summarisedAt === "number" ? saved.summarisedAt : 0,
      diagnosis: isDiagnosis(saved?.diagnosis) ? saved.diagnosis : null,
    };
    listeners.forEach((listener) => listener());
  } catch {
    // An unreadable log starts over; it is only a help for troubleshooting.
  }
}

/** Notes a sign-in that did not go through. Never pass anything that says who the person is. */
export function logSignInError(code: SignInCode, detail?: string) {
  const now = Date.now();
  const note = cleanDetail(detail);
  set({ ...state, events: addEvent(state.events, note ? { at: now, code, detail: note } : { at: now, code }, now) });
}

/** Saves a summary; the failures up to now count as covered by it. */
export function saveDiagnosis(diagnosis: Omit<SavedDiagnosis, "at">) {
  const at = Date.now();
  set({ ...state, summarisedAt: at, diagnosis: { ...diagnosis, at } });
}

export function clearSignInLog() {
  set(empty);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useSignInLog(): State {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
