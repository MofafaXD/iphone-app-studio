import { z } from "zod";

/** The largest backup text the server takes; a vault of a few hundred accounts is far below it. */
export const MAX_BACKUP = 200_000;
export const MAX_BACKUP_BODY = MAX_BACKUP + 20_000;

const idToken = z.string().min(20).max(8000);

/** What the phone may ask of the backup: save this copy, give mine back, or remove mine. Each carries a fresh BankID answer. */
export const backupRequest = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("save"), idToken, backup: z.string().min(2).max(MAX_BACKUP) }),
  z.strictObject({ action: z.literal("restore"), idToken }),
  z.strictObject({ action: z.literal("delete"), idToken }),
]);
export type BackupRequest = z.infer<typeof backupRequest>;
