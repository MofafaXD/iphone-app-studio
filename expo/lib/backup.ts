import { isValidSecret, type OtpSettings } from "./totp";
import { type Account, openVault } from "./vaultData";

/**
 * The account backup. It is built complete but switched off: `backupAllowed` is false for BankID's test
 * environment, where anyone can issue a test BankID for the same personal number, and while it is false no screen
 * offers the backup and nothing leaves the phone. The server side is `src/lib/backup.server.ts`.
 */
export function backupAllowed(issuer: string): boolean {
  const match = /^https:\/\/([a-z0-9.-]+)\/?$/i.exec(issuer);
  return match !== null && !/(^|\.)test\./i.test(match[1] ?? "");
}

export type BackedUpAccount = { service: string; user: string; secret: string } & OtpSettings;
type BackupFile = { v: 1; savedAt: number; accounts: BackedUpAccount[] };

/** The vault as it would be backed up: the accounts without their on-phone ids, and never the example accounts. */
export function toBackup(accounts: readonly Account[], now: number): string {
  const file: BackupFile = {
    v: 1,
    savedAt: now,
    accounts: accounts.filter((a) => !a.sample).map(({ id: _id, sample: _sample, ...rest }) => rest),
  };
  return JSON.stringify(file);
}

/** The accounts in a backup; throws on anything that is not one, so a broken copy never lands in the vault. */
export function fromBackup(raw: string): BackedUpAccount[] {
  const file = JSON.parse(raw) as Partial<BackupFile> | null;
  if (file?.v !== 1 || !Array.isArray(file.accounts)) throw new Error("Not a Nyckel backup");
  const checked = openVault(JSON.stringify({ accounts: file.accounts.map((a, i) => ({ ...a, id: `b-${i}` })) }), "ios");
  if (!checked.every((a) => isValidSecret(a.secret) && a.service.trim().length > 0)) throw new Error("Not a Nyckel backup");
  return checked.map(({ id: _id, sample: _sample, ...rest }) => rest);
}
