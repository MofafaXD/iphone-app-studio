import { backupAllowed, type BackedUpAccount, fromBackup, toBackup } from "./backup";
import { BANKID } from "./bankid";
import { bankIdAvailable, bankIdProof } from "./bankidFlow";
import type { Account } from "./vaultData";

/** On only when the app is built against production BankID; every function below refuses first while it is off. */
export const backupOn = backupAllowed(BANKID.issuer) && bankIdAvailable;

export type BackupFailure = "off" | "cancelled" | "wrong_person" | "unavailable" | "failed";

const TIMEOUT_MS = 20000;

async function send(body: Record<string, string>): Promise<Response | null> {
  // Lovable sets the address for its own builds; the GitHub build sets it in its workflow.
  const base = process.env.EXPO_PUBLIC_LOVABLE_API_URL;
  if (!base) return null;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    return await fetch(`${base.replace(/\/+$/, "")}/api/public/backup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: stop.signal,
    });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** A fresh BankID answer for the server, or why there is none. Nothing is asked while the backup is off. */
async function proof(): Promise<string | BackupFailure> {
  if (!backupOn) return "off";
  const result = await bankIdProof();
  return typeof result === "string" ? result : result.idToken;
}

const failed = (result: string): result is BackupFailure =>
  result === "off" || result === "cancelled" || result === "wrong_person" || result === "unavailable" || result === "failed";

/** Saves the accounts as the person's one backup, replacing the earlier copy. */
export async function saveBackup(accounts: readonly Account[]): Promise<"ok" | BackupFailure> {
  const idToken = await proof();
  if (failed(idToken)) return idToken;
  const response = await send({ action: "save", idToken, backup: toBackup(accounts, Date.now()) });
  if (response?.status === 503) return "off";
  return response?.ok ? "ok" : "failed";
}

/** The accounts in the person's backup; "none" when there is no copy yet. */
export async function restoreBackup(): Promise<BackedUpAccount[] | "none" | BackupFailure> {
  const idToken = await proof();
  if (failed(idToken)) return idToken;
  const response = await send({ action: "restore", idToken });
  if (response?.status === 503) return "off";
  if (response?.status === 404) return "none";
  if (!response?.ok) return "failed";
  try {
    const answer = (await response.json()) as { backup?: unknown } | null;
    return typeof answer?.backup === "string" ? fromBackup(answer.backup) : "failed";
  } catch {
    return "failed";
  }
}

/** Removes the person's copy from the server, for someone who goes back to keeping the codes on the phone only. */
export async function deleteBackup(): Promise<"ok" | BackupFailure> {
  const idToken = await proof();
  if (failed(idToken)) return idToken;
  const response = await send({ action: "delete", idToken });
  if (response?.status === 503) return "off";
  return response?.ok ? "ok" : "failed";
}
