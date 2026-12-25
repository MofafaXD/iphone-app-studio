import { useCallback, useEffect, useState } from "react";

import { type Attempt, authUrl, BANKID, mayOpen, newAttempt, ownerMark, readCallback, readIdToken, tokenRequest } from "./bankid";
import { crypto, secureStore, webBrowser } from "./native";

const OWNER_KEY = "nyckel.bankid.owner";

type Failure = "cancelled" | "unavailable" | "failed";

/** Runs one BankID check in the phone's sign-in window and returns who signed in. */
async function signIn(): Promise<{ subject: string } | Failure> {
  if (!crypto || !webBrowser || !secureStore) return "unavailable";
  try {
    const attempt: Attempt = newAttempt((bytes) => crypto!.getRandomBytes(bytes));
    // A private window: no cookies are kept, so the next check always asks BankID again.
    const result = await webBrowser.openAuthSessionAsync(authUrl(attempt), BANKID.redirectUri, {
      preferEphemeralSession: true,
    });
    if (result.type !== "success") return "cancelled";
    const answer = readCallback(result.url, attempt);
    if (typeof answer === "string") return answer;
    const { url, body } = tokenRequest(answer.code, attempt);
    const ask = () =>
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
        body,
      });
    // Coming back from the BankID app the old connection can be dead; a request that never arrived is safe to resend.
    const response = await ask().catch(ask);
    if (!response.ok) return "failed";
    const tokens = (await response.json()) as { id_token?: unknown };
    const subject = readIdToken(tokens.id_token, attempt, Math.floor(Date.now() / 1000));
    return subject ? { subject } : "failed";
  } catch {
    return "failed";
  }
}

async function linkedOwner(): Promise<string | null> {
  return secureStore ? secureStore.getItemAsync(OWNER_KEY) : null;
}

export async function isBankIdLinked(): Promise<boolean> {
  return Boolean(await linkedOwner());
}

/** True when this app can run a BankID check at all (not in Quick view, not in an install from before BankID). */
export const bankIdAvailable = Boolean(crypto && webBrowser && secureStore);

/** The link is written once and there is no way to remove or replace it: the vault keeps the BankID it got. */
async function saveOwner(subject: string): Promise<"ok" | "failed"> {
  try {
    await secureStore!.setItemAsync(OWNER_KEY, ownerMark(subject), {
      keychainAccessible: secureStore!.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    notify();
    return "ok";
  } catch {
    return "failed";
  }
}

/** The start screen: the person who signs in becomes the only one BankID opens the new vault for. */
export async function createWithBankId(): Promise<"ok" | Failure> {
  if (!bankIdAvailable) return "unavailable";
  try {
    // Never replaces a link that is already there.
    if (await linkedOwner()) return "failed";
  } catch {
    return "failed";
  }
  const result = await signIn();
  return typeof result === "string" ? result : saveOwner(result.subject);
}

/**
 * The BankID way into the vault: a fresh BankID check by the person the vault belongs to.
 * A vault from before BankID has nobody linked; its first BankID sign-in links that person, but only after
 * `confirmOwner` (the phone's biometric check) has shown that the phone's owner is the one signing in.
 */
export async function bankIdCheck(
  confirmOwner: () => Promise<boolean>,
): Promise<"ok" | "wrong_person" | Failure> {
  if (!bankIdAvailable) return "unavailable";
  let linked: string | null;
  try {
    linked = await linkedOwner();
  } catch {
    return "failed";
  }
  const result = await signIn();
  if (typeof result === "string") return result;
  if (linked) {
    const verdict = mayOpen(linked, result.subject);
    return verdict === "not_linked" ? "failed" : verdict;
  }
  if (!(await confirmOwner())) return "cancelled";
  return saveOwner(result.subject);
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Whether a BankID is linked on this phone; null while it is being read. */
export function useBankIdLinked(): boolean | null {
  const [linked, setLinked] = useState<boolean | null>(null);
  const refresh = useCallback(() => {
    linkedOwner().then(
      (owner) => setLinked(Boolean(owner)),
      () => setLinked(false),
    );
  }, []);
  useEffect(() => {
    refresh();
    listeners.add(refresh);
    return () => {
      listeners.delete(refresh);
    };
  }, [refresh]);
  return linked;
}
