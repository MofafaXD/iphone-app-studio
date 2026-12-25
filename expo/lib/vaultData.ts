import { ALGORITHMS, type OtpSettings } from "./totp";

export type Account = {
  id: string;
  service: string;
  user: string;
  secret: string;
  sample?: boolean;
} & OtpSettings;

/** Made-up accounts so Quick view has something to show; a phone never gets them. */
export const sampleAccounts: Account[] = [
  { id: "s-google", service: "Google", user: "elin.lindqvist@gmail.com", secret: "JBSWY3DPEHPK3PXPJBSWY3DP", sample: true },
  { id: "s-github", service: "GitHub", user: "elinlindqvist", secret: "KRSXG5CTMVRXEZLUKRSXG5CT", sample: true },
  { id: "s-avanza", service: "Avanza", user: "elin.lindqvist", secret: "MFRGGZDFMZTWQ2LKMFRGGZDF", sample: true },
  { id: "s-discord", service: "Discord", user: "elin#4471", secret: "ONSWG4TFOQ2DEMZVONSWG4TF", sample: true },
  { id: "s-microsoft", service: "Microsoft", user: "elin@lindqvist.se", secret: "NBSWY3DPO5XXE3DENBSWY3DP", sample: true },
];

function isAccount(value: unknown): value is Account {
  if (!value || typeof value !== "object") return false;
  const a = value as Record<string, unknown>;
  return (
    typeof a.id === "string" &&
    typeof a.service === "string" &&
    typeof a.user === "string" &&
    typeof a.secret === "string" &&
    (a.type === undefined || a.type === "totp" || a.type === "hotp") &&
    (a.algorithm === undefined || ALGORITHMS.includes(a.algorithm as never)) &&
    (a.digits === undefined || a.digits === 6 || a.digits === 8) &&
    (a.period === undefined || (typeof a.period === "number" && a.period >= 1)) &&
    (a.counter === undefined || (typeof a.counter === "number" && a.counter >= 0))
  );
}

/**
 * The accounts a vault opens with, from what storage holds. A phone's first vault is empty.
 * Throws on anything that is not a vault, so it stays closed instead of being written over.
 */
export function openVault(raw: string | null, os: string): Account[] {
  if (raw === null) return os === "web" ? sampleAccounts : [];
  const stored: unknown = JSON.parse(raw);
  const accounts = (stored as { accounts?: unknown } | null)?.accounts;
  if (!Array.isArray(accounts) || !accounts.every(isAccount)) throw new Error("The stored vault is not readable");
  return accounts;
}
