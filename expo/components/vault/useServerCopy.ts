import { useState } from "react";

import { type BackupFailure, deleteBackup, restoreBackup, saveBackup } from "@/lib/backupFlow";
import { useT } from "@/lib/i18n";
import { setStorageChoice } from "@/lib/storageChoice";
import { useVault } from "@/lib/vault";

type Notice = { text: string; bad: boolean } | null;

/** The three things a person can do with their copy on the server, each behind a fresh BankID check. */
export function useServerCopy() {
  const t = useT();
  const { accounts, addAccounts } = useVault();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const problem = (why: Exclude<BackupFailure, "cancelled">) =>
    setNotice({
      bad: true,
      text: t(
        why === "off"
          ? "storage.serverOff"
          : why === "wrong_person"
            ? "lock.wrongPerson"
            : why === "unavailable"
              ? "bankid.oldApp"
              : "backup.failed",
      ),
    });

  const run = async <T,>(work: () => Promise<T>): Promise<T | null> => {
    if (busy) return null;
    setNotice(null);
    setBusy(true);
    try {
      return await work();
    } finally {
      setBusy(false);
    }
  };

  return {
    busy,
    notice,
    /** Saves the codes to the server; from then on the choice is "phone and server". */
    save: async () => {
      const result = await run(() => saveBackup(accounts));
      if (result === null || result === "cancelled") return;
      if (result !== "ok") return problem(result);
      setStorageChoice("server");
      setNotice({ bad: false, text: t("backup.saved") });
    },
    /** Fetches the codes; accounts already here are skipped and a taken name is numbered, as with any import. */
    fetch: async () => {
      const result = await run(restoreBackup);
      if (result === null || result === "cancelled") return;
      if (result === "none") return setNotice({ bad: false, text: t("backup.none") });
      if (typeof result === "string") return problem(result);
      const added = addAccounts(result);
      setStorageChoice("server");
      setNotice({
        bad: false,
        text:
          added === 0 ? t("backup.restoredNone") : added === 1 ? t("backup.restoredOne") : t("backup.restored", { count: added }),
      });
    },
    /** Back to the phone only: the copy on the server is removed first, so "only on the phone" is true. */
    remove: async () => {
      const result = await run(deleteBackup);
      if (result === null || result === "cancelled") return;
      if (result !== "ok") return problem(result);
      setStorageChoice("local");
      setNotice({ bad: false, text: t("storage.nowLocal") });
    },
  };
}
