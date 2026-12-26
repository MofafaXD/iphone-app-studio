import { Platform } from "react-native";

import type { Language } from "./language";
import { type SignInEvent, toReport } from "./signInLog";

export type Diagnosis = { summary: string; cause: string; steps: string[] };

/**
 * Sends the given sign-in failures (kind, age and cleaned note only) to the app's server, where an AI model writes
 * the cause and the next steps. Called only when the person asks for a summary.
 */
export async function askDiagnosis(
  events: readonly SignInEvent[],
  language: Language,
): Promise<Diagnosis | "unavailable" | "busy" | "failed"> {
  // Lovable sets the address for Quick view and its own builds; the GitHub build sets it in its workflow.
  const base = process.env.EXPO_PUBLIC_LOVABLE_API_URL;
  if (!base) return "unavailable";
  try {
    const response = await fetch(`${base.replace(/\/+$/, "")}/api/public/signin-diagnosis`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        language,
        platform: Platform.OS === "ios" || Platform.OS === "android" ? Platform.OS : "web",
        events: toReport(events, Date.now()),
      }),
    });
    if (response.status === 503) return "busy";
    if (!response.ok) return "failed";
    const answer = (await response.json()) as Partial<Diagnosis> | null;
    if (
      typeof answer?.summary !== "string" ||
      typeof answer.cause !== "string" ||
      !Array.isArray(answer.steps) ||
      !answer.steps.every((step) => typeof step === "string")
    )
      return "failed";
    return { summary: answer.summary, cause: answer.cause, steps: answer.steps };
  } catch {
    return "failed";
  }
}
