/** The part of the phone's own Face ID, Touch ID or passcode check that unlocking needs. */
export type DeviceAuth = {
  authenticateAsync: (options: {
    promptMessage: string;
    cancelLabel: string;
  }) => Promise<{ success: boolean; error?: string }>;
};

export type CheckResult = "ok" | "cancelled" | "unavailable" | "not_set_up" | "failed";

/**
 * Every way into the vault ends here. On a phone nothing opens it without the phone's own check,
 * the BankID stand-in included; only Quick view, which has no such check, passes without one.
 */
export async function deviceCheck(os: string, auth: DeviceAuth | null): Promise<CheckResult> {
  if (os === "web") return "ok";
  if (!auth) return "unavailable";
  try {
    const result = await auth.authenticateAsync({ promptMessage: "Lås upp Nyckel", cancelLabel: "Avbryt" });
    if (result.success) return "ok";
    const error = result.error ?? "";
    if (error === "not_enrolled" || error === "passcode_not_set" || error === "not_available") return "not_set_up";
    return /cancel/.test(error) ? "cancelled" : "failed";
  } catch {
    return "failed";
  }
}
