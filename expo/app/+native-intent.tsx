import { isBankIdReturn } from "@/lib/bankid";

/** The BankID app opens the app's own link only to bring it back to the front: stay on the screen that was open. */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  try {
    if (isBankIdReturn(path)) return initial ? "/" : null;
  } catch {
    // Fall through to the path as it came.
  }
  return path;
}
