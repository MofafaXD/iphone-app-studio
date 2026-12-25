/**
 * The first start goes through BankID: the vault is created by signing in. A phone that already has a vault, or an
 * install that cannot run BankID, goes to the lock screen instead, so nobody is shut out of codes they already have.
 */
export function setupNeeded(state: {
  os: string;
  bankIdAvailable: boolean;
  bankIdLinked: boolean;
  hasVault: boolean;
  /** Quick view has no BankID; it only remembers that the start screen was passed. */
  previewPassed: boolean;
}): boolean {
  if (state.os === "web") return !state.previewPassed;
  return state.bankIdAvailable && !state.bankIdLinked && !state.hasVault;
}
