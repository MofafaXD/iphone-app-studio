import AsyncStorage from "@react-native-async-storage/async-storage";
import { colorScheme } from "nativewind";
import { useSyncExternalStore } from "react";

/** "system" follows what the phone is set to. */
export type Appearance = "system" | "light" | "dark";

const KEY = "nyckel.appearance";
let current: Appearance = "system";
const listeners = new Set<() => void>();

function apply(next: Appearance) {
  current = next;
  colorScheme.set(next);
  listeners.forEach((listener) => listener());
}

/** Puts back the appearance chosen last time; until it answers, the app follows the phone. */
export async function loadAppearance() {
  try {
    const saved = await AsyncStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") apply(saved);
  } catch {
    // Nothing saved or storage unavailable: keep following the phone.
  }
}

export function setAppearance(next: Appearance) {
  apply(next);
  AsyncStorage.setItem(KEY, next).catch(() => {});
}

export function useAppearance(): Appearance {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => current,
  );
}
