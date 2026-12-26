import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useSyncExternalStore } from "react";
import { Platform } from "react-native";

import { type Language, type LanguageChoice, pickLanguage, type TextKey, translate } from "./language";
import { localization } from "./native";

export type { LanguageChoice, TextKey };

declare const navigator: { languages?: readonly string[]; language?: string } | undefined;

const KEY = "nyckel.language";
let choice: LanguageChoice = "system";
const listeners = new Set<() => void>();

/** The languages the phone is set to, most wanted first; Quick view answers with the browser's. */
function phoneLanguages(): readonly string[] {
  try {
    if (Platform.OS === "web") return navigator?.languages ?? (navigator?.language ? [navigator.language] : []);
    return localization?.getLocales().map((locale) => locale.languageTag) ?? [];
  } catch {
    return [];
  }
}

let current: Language = pickLanguage(choice, phoneLanguages());

function apply(next: LanguageChoice) {
  choice = next;
  current = pickLanguage(next, phoneLanguages());
  listeners.forEach((listener) => listener());
}

/** Puts back the language chosen last time; until it answers, the app follows the phone. */
export async function loadLanguage() {
  try {
    const saved = await AsyncStorage.getItem(KEY);
    if (saved === "sv" || saved === "en") apply(saved);
  } catch {
    // Nothing saved or storage unavailable: keep following the phone.
  }
}

export function setLanguage(next: LanguageChoice) {
  apply(next);
  AsyncStorage.setItem(KEY, next).catch(() => {});
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useLanguageChoice(): LanguageChoice {
  return useSyncExternalStore(subscribe, () => choice, () => choice);
}

/** The language in use right now. */
export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, () => current, () => current);
}

export type Translate = (key: TextKey, values?: Record<string, string | number>) => string;

/** The app's text in the language in use; the screen redraws when the language changes. */
export function useT(): Translate {
  const language = useSyncExternalStore(subscribe, () => current, () => current);
  return useCallback((key, values) => translate(language, key, values), [language]);
}
