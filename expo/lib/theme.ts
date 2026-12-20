import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
// Nyckel's idea: a printed code card. Ink on plain ground, codes in a machine's type, key-tag yellow on the lock.
export const palette = {
  light: {
    background: "#ffffff",
    foreground: "#111111",
    card: "#f6f6f4",
    cardForeground: "#111111",
    primary: "#111111",
    primaryForeground: "#ffffff",
    secondary: "#f0f0ee",
    secondaryForeground: "#111111",
    muted: "#f0f0ee",
    mutedForeground: "#5f5f5a",
    destructive: "#c4161c",
    destructiveForeground: "#ffffff",
    border: "#e4e4e0",
    input: "#f0f0ee",
    success: "#0a7a4b",
    key: "#ffd400",
    keyForeground: "#111111",
  },
  dark: {
    background: "#0c0c0b",
    foreground: "#f4f4f1",
    card: "#171716",
    cardForeground: "#f4f4f1",
    primary: "#f4f4f1",
    primaryForeground: "#111111",
    secondary: "#1e1e1d",
    secondaryForeground: "#f4f4f1",
    muted: "#1e1e1d",
    mutedForeground: "#a3a39e",
    destructive: "#ff6b60",
    destructiveForeground: "#111111",
    border: "#2c2c2a",
    input: "#1e1e1d",
    success: "#34d399",
    key: "#ffd400",
    keyForeground: "#111111",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
