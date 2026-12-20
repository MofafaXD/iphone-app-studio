import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
// Nyckel's idea: a quiet vault where each code drains with its ring; dark in both appearances.
const vault = {
  background: "#0b0f19",
  foreground: "#f1f5f9",
  card: "#111827",
  cardForeground: "#f1f5f9",
  primary: "#38bdf8",
  primaryForeground: "#06202e",
  secondary: "#1b2436",
  secondaryForeground: "#f1f5f9",
  muted: "#1b2436",
  mutedForeground: "#94a3b8",
  destructive: "#f87171",
  destructiveForeground: "#2a0a0a",
  border: "#263046",
  input: "#1b2436",
  success: "#34d399",
} as const;

export const palette = { light: vault, dark: vault } as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// Nyckel has one appearance, so every part that asks for the scheme gets the dark one.
export function useAppColorScheme(): ColorScheme {
  return "dark";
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
