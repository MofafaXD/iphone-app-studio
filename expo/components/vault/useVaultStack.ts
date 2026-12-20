import type { NativeStackNavigationOptions } from "expo-router/native-stack";
import { Platform } from "react-native";

import { platformStackOptions } from "@/components/native";
import { useThemeColors } from "@/lib/theme";

/** The native bar with a large title on the vault's ground, shared by both tabs. */
export function useVaultStack(): NativeStackNavigationOptions {
  const c = useThemeColors();
  return {
    ...platformStackOptions,
    headerShown: true,
    headerLargeTitleEnabled: true,
    headerShadowVisible: false,
    headerTintColor: c.foreground,
    headerTitleStyle: { color: c.foreground },
    headerLargeTitleStyle: { color: c.foreground },
    headerStyle: Platform.OS === "web" ? { backgroundColor: c.background } : undefined,
    contentStyle: { backgroundColor: c.background },
  };
}
