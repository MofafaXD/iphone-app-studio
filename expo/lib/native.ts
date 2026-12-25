import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

// These packages need the native part in the installed app; an older install without it must not close at launch.
type ClipboardModule = typeof import("expo-clipboard");
type SecureStoreModule = typeof import("expo-secure-store");
type LocalAuthModule = typeof import("expo-local-authentication");
type CameraModule = typeof import("expo-camera");
type ScreenCaptureModule = typeof import("expo-screen-capture");
type CryptoModule = typeof import("expo-crypto");
type WebBrowserModule = typeof import("expo-web-browser");
type LocalizationModule = typeof import("expo-localization");

export const clipboard: ClipboardModule | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoClipboard") ? require("expo-clipboard") : null;

export const secureStore: SecureStoreModule | null =
  Platform.OS !== "web" && requireOptionalNativeModule("ExpoSecureStore") ? require("expo-secure-store") : null;

/** The phone's own Face ID, Touch ID or fingerprint check; Quick view has none. */
export const localAuth: LocalAuthModule | null =
  Platform.OS !== "web" && requireOptionalNativeModule("ExpoLocalAuthentication")
    ? require("expo-local-authentication")
    : null;

export const camera: CameraModule | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoCamera") ? require("expo-camera") : null;

/** Stops screenshots and screen recordings of the codes; an install from before it was added has none. */
export const screenCapture: ScreenCaptureModule | null =
  Platform.OS !== "web" && requireOptionalNativeModule("ExpoScreenCapture") ? require("expo-screen-capture") : null;

/** Secure random numbers for the BankID sign-in. */
export const crypto: CryptoModule | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoCrypto") ? require("expo-crypto") : null;

/** The phone's own sign-in window, where the BankID check runs; Quick view cannot return from it to the app. */
export const webBrowser: WebBrowserModule | null =
  Platform.OS !== "web" && requireOptionalNativeModule("ExpoWebBrowser") ? require("expo-web-browser") : null;

/** Tells which language the phone is set to; an install from before it was added follows English. */
export const localization: LocalizationModule | null =
  Platform.OS !== "web" && requireOptionalNativeModule("ExpoLocalization") ? require("expo-localization") : null;
