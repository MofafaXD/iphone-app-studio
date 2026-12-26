import { GatewayError } from "@lovable.dev/ai-gateway";
import { createFileRoute } from "@tanstack/react-router";

import { diagnosisInput, MAX_BODY } from "@/lib/signin-diagnosis";
import { diagnose } from "@/lib/signin-diagnosis.server";

// Quick view runs in a browser on another origin; the phone itself needs no CORS.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });

/**
 * The troubleshooting view in the phone app posts its new sign-in failures here and gets the cause and next steps.
 * A locked-out person cannot sign in, so the caller cannot be verified: the route takes only kinds from a fixed
 * list, stores nothing and returns nothing private.
 */
export const Route = createFileRoute("/api/public/signin-diagnosis")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
      POST: async ({ request }) => {
        const raw = await request.text();
        if (raw.length > MAX_BODY) return answer({ error: "invalid" }, 413);
        let body: unknown;
        try {
          body = JSON.parse(raw);
        } catch {
          return answer({ error: "invalid" }, 400);
        }
        const input = diagnosisInput.safeParse(body);
        if (!input.success) return answer({ error: "invalid" }, 400);
        try {
          return answer(await diagnose(input.data));
        } catch (error) {
          if (error instanceof GatewayError) {
            console.error("sign-in diagnosis failed", JSON.stringify(error.toJSON()));
            if (error.httpStatus === 402 || error.httpStatus === 429) return answer({ error: "busy" }, 503);
          } else {
            console.error("sign-in diagnosis failed", error instanceof Error ? error.message : "unknown");
          }
          return answer({ error: "failed" }, 502);
        }
      },
    },
  },
});
