import { streamResponse } from "@lovable.dev/ai-gateway";

import {
  type Diagnosis,
  DIAGNOSIS_INSTRUCTIONS,
  type DiagnosisInput,
  diagnosisJsonSchema,
  diagnosisOutput,
  diagnosisPrompt,
} from "./signin-diagnosis";

/** Asks the model for the cause and next steps; throws when the answer did not finish or is not the agreed shape. */
export async function diagnose(input: DiagnosisInput): Promise<Diagnosis> {
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    instructions: DIAGNOSIS_INSTRUCTIONS,
    input: [{ role: "user", content: diagnosisPrompt(input) }],
    text: { format: { type: "json_schema", name: "sign_in_diagnosis", strict: true, schema: diagnosisJsonSchema } },
  });
  let text = "";
  let completed = false;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") text += event.delta;
    else if (event.type === "response.completed") completed = true;
  }
  if (!completed) throw new Error("The diagnosis did not finish");
  return diagnosisOutput.parse(JSON.parse(text));
}
