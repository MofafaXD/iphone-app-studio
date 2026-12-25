import { Platform } from "react-native";

import { isBankIdLinked } from "./bankidFlow";
import { boundVerdict, mayBind } from "./faceBinding";
import { localAuth, secureStore } from "./native";
import { type CheckResult, deviceCheck } from "./unlock";

/** Says that the vault is bound; readable without a prompt. */
const BOUND_KEY = "nyckel.faceid.bound";
/** Saved under the phone's current biometrics: the phone gives it back only to the same Face ID. */
const MARK_KEY = "nyckel.faceid.mark";

async function isBound(): Promise<boolean> {
  return Platform.OS === "ios" && secureStore !== null && (await secureStore.getItemAsync(BOUND_KEY)) !== null;
}

/**
 * Ties the vault to the Face ID that is on the phone right now. Called after a way in has succeeded: always after
 * BankID, and after Face ID on a vault that is not bound yet. Saving the mark asks for nothing.
 */
export async function bindFace(): Promise<void> {
  try {
    if (!secureStore || !mayBind({ os: Platform.OS, bankIdLinked: await isBankIdLinked() })) return;
    // The old mark may belong to a Face ID that is gone; removing it needs no check.
    await secureStore.deleteItemAsync(MARK_KEY);
    await secureStore.setItemAsync(MARK_KEY, "1", {
      requireAuthentication: true,
      keychainAccessible: secureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    // Written last: a vault only counts as bound once its mark is in place.
    await secureStore.setItemAsync(BOUND_KEY, "1", {
      keychainAccessible: secureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch {
    // A phone that cannot save the mark keeps working as before. If the vault was bound already it stays so, and
    // BankID remains the way in.
  }
}

/** The biometric way into the vault. "changed" means Face ID is not the one the vault was bound to. */
export async function faceCheck(text: { prompt: string; cancel: string }): Promise<CheckResult | "changed"> {
  let bound: boolean;
  try {
    bound = await isBound();
  } catch {
    return "failed";
  }
  if (!bound) {
    const result = await deviceCheck(Platform.OS, localAuth, text);
    if (result === "ok") await bindFace();
    return result;
  }
  try {
    if (!localAuth) return "unavailable";
    if (!(await localAuth.isEnrolledAsync())) return "not_set_up";
    // Reading the mark is the check: the phone asks for Face ID, never the passcode, before it hands the mark over.
    const mark = await secureStore!.getItemAsync(MARK_KEY, {
      requireAuthentication: true,
      authenticationPrompt: text.prompt,
    });
    return boundVerdict(mark);
  } catch (error) {
    return /cancel/i.test(error instanceof Error ? error.message : String(error)) ? "cancelled" : "failed";
  }
}
