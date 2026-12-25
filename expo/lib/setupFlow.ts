import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

import { bankIdAvailable, isBankIdLinked } from "./bankidFlow";
import { setupNeeded } from "./setup";
import { hasSavedVault } from "./vault";

const PREVIEW_KEY = "nyckel.setup.preview";

/** Whether this start should open on the BankID start screen. A phone that cannot answer goes to the lock screen. */
export async function readSetupNeeded(): Promise<boolean> {
  try {
    if (Platform.OS === "web") {
      const previewPassed = (await AsyncStorage.getItem(PREVIEW_KEY)) !== null;
      return setupNeeded({ os: "web", bankIdAvailable, bankIdLinked: false, hasVault: false, previewPassed });
    }
    const [bankIdLinked, hasVault] = await Promise.all([isBankIdLinked(), hasSavedVault()]);
    return setupNeeded({ os: Platform.OS, bankIdAvailable, bankIdLinked, hasVault, previewPassed: false });
  } catch {
    return false;
  }
}

export function passPreviewSetup() {
  AsyncStorage.setItem(PREVIEW_KEY, "1").catch(() => {});
}
