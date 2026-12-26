import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { backupOn } from "./backupFlow";

/** Where the codes are kept: on this phone only (free), or on the phone and the server (a monthly fee). */
export type StorageChoice = "local" | "server";

const KEY = "nyckel.storage";
let current: StorageChoice = "local";
const listeners = new Set<() => void>();

/** What a saved value means. While the server cannot be used, everything is kept on the phone only. */
export function storageChoiceFrom(saved: string | null, serverUsable: boolean): StorageChoice {
  return serverUsable && saved === "server" ? "server" : "local";
}

export async function loadStorageChoice() {
  try {
    current = storageChoiceFrom(await AsyncStorage.getItem(KEY), backupOn);
    listeners.forEach((listener) => listener());
  } catch {
    // Nothing saved or storage unavailable: phone only.
  }
}

export function setStorageChoice(next: StorageChoice) {
  current = storageChoiceFrom(next, backupOn);
  listeners.forEach((listener) => listener());
  AsyncStorage.setItem(KEY, current).catch(() => {});
}

export function useStorageChoice(): StorageChoice {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => current,
  );
}
