import { createFileRoute } from "@tanstack/react-router";

import { backupRequest, MAX_BACKUP_BODY } from "@/lib/backup";
import { type BackupStore, backupSwitch, fetchKeys, handleBackup } from "@/lib/backup.server";

// Quick view runs in a browser on another origin; the phone itself needs no CORS.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });

/**
 * The account backup. The caller is verified in the handler: every request carries a fresh BankID answer whose
 * signature, issuer, audience and age the server checks, and a person reaches only the copy under their own BankID.
 * Until production BankID is configured the route is off and answers 503 before it reads anything.
 */
export const Route = createFileRoute("/api/public/backup")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
      POST: async ({ request }) => {
        const env = {
          issuer: process.env["BACKUP_BANKID_ISSUER"],
          clientId: process.env["BACKUP_BANKID_CLIENT_ID"],
          key: process.env["BACKUP_KEY"],
        };
        if (!backupSwitch(env)) return answer({ error: "off" }, 503);
        const raw = await request.text();
        if (raw.length > MAX_BACKUP_BODY) return answer({ error: "invalid" }, 413);
        let body: unknown;
        try {
          body = JSON.parse(raw);
        } catch {
          return answer({ error: "invalid" }, 400);
        }
        const input = backupRequest.safeParse(body);
        if (!input.success) return answer({ error: "invalid" }, 400);
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const store: BackupStore = {
            read: async (owner) => {
              const { data, error } = await supabaseAdmin
                .from("vault_backups")
                .select("sealed")
                .eq("owner", owner)
                .maybeSingle();
              if (error) throw new Error("backup read failed");
              return data?.sealed ?? null;
            },
            write: async (owner, sealed) => {
              const { error } = await supabaseAdmin
                .from("vault_backups")
                .upsert({ owner, sealed, updated_at: new Date().toISOString() });
              if (error) throw new Error("backup write failed");
            },
            remove: async (owner) => {
              const { error } = await supabaseAdmin.from("vault_backups").delete().eq("owner", owner);
              if (error) throw new Error("backup delete failed");
            },
          };
          const result = await handleBackup(input.data, {
            env,
            keys: fetchKeys,
            store,
            nowSeconds: Math.floor(Date.now() / 1000),
          });
          return answer(result.body, result.status);
        } catch (error) {
          // Never the token or the backup: only what went wrong.
          console.error("backup failed", error instanceof Error ? error.message : "unknown");
          return answer({ error: "failed" }, 500);
        }
      },
    },
  },
});
