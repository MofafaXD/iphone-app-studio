// Gesture handler must load before navigation modules (Expo Router requirement).
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "../global.css";
import Constants from "expo-constants";
import { Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colorScheme } from "nativewind";
import { useEffect, useLayoutEffect, useState } from "react";
import { AppState, Platform, StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { LovablePreviewErrorReporter } from "../components/lovable-preview-error-reporter";
import { isEmbeddedWeb, LovablePreviewSafeArea } from "../components/lovable-preview-safe-area";
import { LovablePreviewTextSelection } from "../components/lovable-preview-text-selection";
import { LovableSimulatorGuard } from "../components/lovable-simulator-guard";
import { platformStackOptions } from "../components/native/stackOptions";
import { OSBridge } from "../components/os/OSBridge";
import { ExpandHost } from "../components/ui/ExpandCard";
import { ReduceMotionSync, useEntranceReady } from "../lib/motion";
import { navigationThemes, useAppColorScheme } from "../lib/theme";
import { ToastHost } from "../components/ui/Toast";
import { LockScreen } from "../components/vault/LockScreen";
import { SetupScreen } from "../components/vault/SetupScreen";
import { useThemeColors } from "../lib/theme";
import { loadAppearance } from "../lib/appearance";
import { loadLanguage } from "../lib/i18n";
import { readSetupNeeded } from "../lib/setupFlow";
import { screenCapture } from "../lib/native";
import { useVault, VaultProvider } from "../lib/vault";

// Only Quick view has a document; the phone's type check has no DOM types.
declare const document: {
  documentElement: { classList: { toggle(token: string, force?: boolean): void } };
};

const userInterfaceStyle = Constants.expoConfig?.userInterfaceStyle ?? "light";

// A screen opened directly by a reload gets the home screen under it, so back works.
// Resolved from existing routes: an anchor naming a missing route throws on launch.
const homeRoutes =
  __DEV__ && isEmbeddedWeb
    ? require.context("./", true, /^\.\/(?:(?:\([^/]+\)\/)?index|\([^/]+\)\/_layout)\.[jt]sx?$/)
    : null;

/** Returns the route name of the app's home screen, or undefined when there is no single one. */
function findHomeRoute(routeFiles: string[]): string | undefined {
  const groups = routeFiles
    .filter((file) => /\/index\.[jt]sx?$/.test(file))
    .map((file) => /^\.\/(\([^/]+\))\//.exec(file)?.[1]);
  if (groups.includes(undefined)) return "index";
  if (groups.length !== 1) return undefined;
  // A group without its own _layout names its home route "(group)/index".
  const group = groups[0];
  // Expo Router splits an array group such as "(home,search)" into routes named per member.
  if (group?.includes(",")) return undefined;
  return routeFiles.some((file) => file.startsWith(`./${group}/_layout.`))
    ? group
    : `${group}/index`;
}

export const unstable_settings = {
  get anchor() {
    return homeRoutes ? findHomeRoute(homeRoutes.keys()) : undefined;
  },
};

export default function RootLayout() {
  const scheme = useAppColorScheme();
  const entranceReady = useEntranceReady();

  useLayoutEffect(() => {
    // Native applies app.json's userInterfaceStyle itself; on web nothing reads it, so seed NativeWind's store.
    if (Platform.OS !== "web") return;
    colorScheme.set(userInterfaceStyle === "automatic" ? "system" : userInterfaceStyle);
  }, []);

  useLayoutEffect(() => {
    // NativeWind's web store follows the OS while unpinned but only toggles <html>'s `dark` class from set().
    if (Platform.OS !== "web") return;
    document.documentElement.classList.toggle("dark", scheme === "dark");
  }, [scheme]);

  // A few milliseconds on Android and web, while storage answers which screens have had their entrance.
  if (!entranceReady) return null;

  return (
    // Native gesture components need this root, and Expo Router does not provide it.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LovablePreviewErrorReporter>
          <LovablePreviewSafeArea>
            <LovableSimulatorGuard>
              <ThemeProvider value={navigationThemes[scheme]}>
                <LovablePreviewTextSelection />
                <ReduceMotionSync />
                <OSBridge />
                <StatusBar style="auto" />
                <VaultProvider>
                  <Gate />
                </VaultProvider>
                <ToastHost />
              </ThemeProvider>
            </LovableSimulatorGuard>
          </LovablePreviewSafeArea>
        </LovablePreviewErrorReporter>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// The vault's screens exist only while it is open: locking unmounts them, codes and all.
function Gate() {
  const { unlocked, touch } = useVault();
  useEffect(() => {
    // No screenshots or screen recordings of the app, where the phone can stop them.
    screenCapture?.preventScreenCaptureAsync().catch(() => {});
    loadAppearance();
    loadLanguage();
    readSetupNeeded().then(setSetup);
  }, []);
  // Null while the phone answers whether a vault exists; the first start goes through BankID.
  const [setup, setSetup] = useState<boolean | null>(null);
  const c = useThemeColors();
  // Covers the codes the moment the app leaves the foreground, so the app switcher's picture shows none.
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = AppState.addEventListener("change", (state) => setAway(state !== "active"));
    return () => sub.remove();
  }, []);
  if (!unlocked) {
    if (setup === null) return <View className="flex-1 bg-key" />;
    return setup ? <SetupScreen onDone={() => setSetup(false)} /> : <LockScreen />;
  }
  return (
    // Any touch counts as using the vault and puts off the autolock.
    <View style={{ flex: 1 }} onTouchStart={touch}>
      <ExpandHost>
        <Stack
          screenOptions={{
            headerShown: false,
            ...platformStackOptions,
            contentStyle: { backgroundColor: c.background },
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="add"
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: "fitToContents",
              sheetGrabberVisible: true,
            }}
          />
        </Stack>
      </ExpandHost>
      {away ? (
        <View pointerEvents="none" className="bg-key" style={StyleSheet.absoluteFill} />
      ) : null}
    </View>
  );
}
