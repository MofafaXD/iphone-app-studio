/**
 * The vault is tied to the Face ID (or Touch ID) that was on the phone when it was bound. If that changes, the
 * phone's biometrics no longer open the vault; only the vault's BankID does, and that unlock ties it to the new one.
 * The accounts are never erased by a change.
 */

/** Binding is only ever turned on for a vault with a BankID, so there is always a way back in. */
export function mayBind(state: { os: string; bankIdLinked: boolean }): boolean {
  return state.os === "ios" && state.bankIdLinked;
}

/**
 * What a bound vault makes of the mark it saved under the phone's biometrics. The phone hands the mark back only
 * for the same Face ID it was saved under; after a change it is gone.
 */
export function boundVerdict(mark: string | null): "ok" | "changed" {
  return mark ? "ok" : "changed";
}
