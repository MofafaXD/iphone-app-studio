/** The part of the phone's own Face ID, Touch ID or fingerprint check that unlocking needs. */
export type DeviceAuth = {
  /** True when the phone has Face ID, Touch ID or a fingerprint set up. */
  isEnrolledAsync: () => Promise<boolean>;
  authenticateAsync: (options: {
    promptMessage: string;
    cancelLabel: string;
    disableDeviceFallback: boolean;
    fallbackLabel: string;
    biometricsSecurityLevel: "strong";
  }) => Promise<{ success: boolean; error?: string }>;
};

export type CheckResult = "ok" | "cancelled" | "unavailable" | "not_set_up" | "locked_out" | "failed";

/**
 * Every way into the vault ends here. On a phone nothing opens it without the phone's biometric check:
 * the phone's passcode is never accepted in its place. Only Quick view, which has no such check, passes without one.
 */
export async function deviceCheck(
  os: string,
  auth: DeviceAuth | null,
  text: { prompt: string; cancel: string } = { prompt: "Lås upp Nyckel", cancel: "Avbryt" },
): Promise<CheckResult> {
  if (os === "web") return "ok";
  if (!auth) return "unavailable";
  try {
    // Asked first: without biometrics there is nothing to prompt for, and the passcode is not an option.
    if (!(await auth.isEnrolledAsync())) return "not_set_up";
    const result = await auth.authenticateAsync({
      promptMessage: text.prompt,
      cancelLabel: text.cancel,
      // Biometrics only: no passcode after failed attempts, and no "Enter Passcode" button in the prompt.
      disableDeviceFallback: true,
      fallbackLabel: "",
      // On Android, only the strongest class of fingerprint or face sensor counts.
      biometricsSecurityLevel: "strong",
    });
    if (result.success) return "ok";
    const error = result.error ?? "";
    if (error === "not_enrolled" || error === "passcode_not_set" || error === "not_available") return "not_set_up";
    if (error === "lockout") return "locked_out";
    return /cancel|fallback/.test(error) ? "cancelled" : "failed";
  } catch {
    return "failed";
  }
}
