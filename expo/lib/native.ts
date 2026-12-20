import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

// Both packages need the native part in the installed app; an older install without it must not close at launch.
type ClipboardModule = typeof import("expo-clipboard");
type SecureStoreModule = typeof import("expo-secure-store");

export const clipboard: ClipboardModule | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoClipboard") ? require("expo-clipboard") : null;

export const secureStore: SecureStoreModule | null =
  Platform.OS !== "web" && requireOptionalNativeModule("ExpoSecureStore") ? require("expo-secure-store") : null;
