/**
 * The record of sign-ins to the vault that did not go through. It holds a kind and a time, sometimes a short
 * technical note; never a code, a key, a name or a personal number. The troubleshooting view shows it, and only
 * when the person asks does it send the new entries to the server for a summary. The server keeps the same list of
 * kinds in `src/lib/signin-diagnosis.ts`.
 */
export const SIGN_IN_CODES = [
  "face_unavailable",
  "face_not_set_up",
  "face_locked_out",
  "face_failed",
  "face_changed",
  "bankid_unavailable",
  "bankid_window",
  "bankid_state_mismatch",
  "bankid_denied",
  "bankid_network",
  "bankid_token_rejected",
  "bankid_answer_invalid",
  "bankid_wrong_person",
  "bankid_save_failed",
  "vault_read_failed",
  "storage_failed",
] as const;

export type SignInCode = (typeof SIGN_IN_CODES)[number];
export type SignInEvent = { at: number; code: SignInCode; detail?: string };

export const MAX_KEPT = 50;
export const KEEP_DAYS = 30;
/** The most the server takes in one summary. */
export const MAX_SENT = 30;

const DAY = 24 * 60 * 60 * 1000;

/**
 * A technical note made safe to keep and send: lower-case letters, digits and a little punctuation, at most 80
 * characters, and any run of six or more digits blanked, so a personal number can never ride along.
 */
export function cleanDetail(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const text = raw
    .toLowerCase()
    .replace(/\d{6,}/g, " ")
    .replace(/[^a-z0-9_ .:-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80)
    .trim();
  return text.length > 0 ? text : undefined;
}

/** The log with one more failure, newest first; old entries and the overflow fall away. */
export function addEvent(list: readonly SignInEvent[], event: SignInEvent, now: number): SignInEvent[] {
  return [event, ...list].filter((e) => now - e.at < KEEP_DAYS * DAY).slice(0, MAX_KEPT);
}

/** The failures that no summary has covered yet. */
export function newSince(list: readonly SignInEvent[], summarisedAt: number): SignInEvent[] {
  return list.filter((e) => e.at > summarisedAt);
}

/** What leaves the phone for a summary: the kind, how long ago, and the cleaned note. Nothing else. */
export function toReport(
  events: readonly SignInEvent[],
  now: number,
): { code: SignInCode; minutesAgo: number; detail?: string }[] {
  return events.slice(0, MAX_SENT).map((e) => {
    const detail = cleanDetail(e.detail);
    const minutesAgo = Math.min(Math.max(Math.round((now - e.at) / 60000), 0), 60 * 24 * 31);
    return detail ? { code: e.code, minutesAgo, detail } : { code: e.code, minutesAgo };
  });
}

export function isSignInEvent(value: unknown): value is SignInEvent {
  if (!value || typeof value !== "object") return false;
  const e = value as Record<string, unknown>;
  const detail = e["detail"];
  return (
    typeof e["at"] === "number" &&
    SIGN_IN_CODES.includes(e["code"] as SignInCode) &&
    (detail === undefined || typeof detail === "string")
  );
}
