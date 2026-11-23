import { createOpenAI } from "@ai-sdk/openai";
import { streamText, Output, NoObjectGeneratedError } from "ai";
import { createLovableAiGatewayRunIdFetch } from "./run-id.ts";
import { bilingualSchema } from "../content";

export type GeneratedPost = {
  ru: { title: string; body: string };
  en: { title: string; body: string };
};

export async function generateBilingualPost(
  prompt: string,
  system: string,
): Promise<GeneratedPost> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("AI is not configured");
  const runIdFetch = createLovableAiGatewayRunIdFetch(undefined);
  const provider = createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });
  const result = streamText({
    model: provider.responses("openai/gpt-6-astra"),
    instructions: system,
    maxRetries: 0,
    messages: [{ role: "user", content: prompt }],
    output: Output.object({ schema: bilingualSchema }),
    providerOptions: {
      openai: {
        store: false,
        forceReasoning: true,
        reasoningEffort: "low",
        reasoningSummary: "auto",
        include: ["reasoning.encrypted_content"],
      },
    },
  });
  try {
    const parsed = await result.output;
    if (
      !parsed.ru.body.trim() ||
      !parsed.en.body.trim() ||
      !parsed.ru.title.trim() ||
      !parsed.en.title.trim()
    )
      throw new Error("AI вернул неполный пост / AI returned an incomplete post");
    return parsed;
  } catch (error) {
    if (NoObjectGeneratedError.isInstance(error))
      throw new Error(
        "AI не вернул обе языковые версии. Пост не сохранён. / AI did not return both languages. Post was not saved.",
      );
    if (
      error &&
      typeof error === "object" &&
      "responseBody" in error &&
      typeof error.responseBody === "string"
    ) {
      try {
        const parsed = JSON.parse(error.responseBody) as {
          message?: string;
          error?: { message?: string };
        };
        const message = parsed.message ?? parsed.error?.message;
        if (message) throw new Error(message);
      } catch (parsedError) {
        if (parsedError instanceof Error && !(parsedError instanceof SyntaxError))
          throw parsedError;
      }
    }
    throw error;
  }
}
