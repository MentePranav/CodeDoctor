import type { ITeachProvider, TeachInput } from "./provider.interface";
import type { AITeachResponse } from "@/lib/validation";
import { aiTeachResponseSchema } from "@/lib/validation";
import { AppError } from "@/server/errors";
import {
  CODEDOCTOR_TEACH_SYSTEM_INSTRUCTION,
  buildTeachUserPrompt,
} from "./prompts";

export class GeminiTeachProvider implements ITeachProvider {
  private readonly apiKey: string;
  private readonly modelName: string;

  constructor(apiKey?: string, modelName = "gemini-2.5-flash") {
    this.apiKey =
      apiKey || process.env.AI_API_KEY || process.env.GEMINI_API_KEY || "";
    this.modelName = modelName;
  }

  isConfigured(): boolean {
    return (
      Boolean(this.apiKey) &&
      !this.apiKey.includes("placeholder") &&
      this.apiKey.length > 5
    );
  }

  async explain(input: TeachInput): Promise<AITeachResponse> {
    if (!this.isConfigured()) {
      throw new AppError(
        "AI teach provider credentials are not configured in this environment.",
        503,
        "AI_PROVIDER_UNAVAILABLE"
      );
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${this.modelName}:generateContent?key=${encodeURIComponent(
      this.apiKey
    )}`;

    const userPrompt = buildTeachUserPrompt(input);

    const requestPayload = {
      systemInstruction: {
        parts: [{ text: CODEDOCTOR_TEACH_SYSTEM_INSTRUCTION }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    };

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestPayload),
      });

      if (!response.ok) {
        throw new AppError(
          `AI Provider returned HTTP ${response.status}`,
          503,
          "AI_PROVIDER_UNAVAILABLE"
        );
      }

      const json = await response.json();
      const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!rawText) {
        throw new AppError(
          "AI teach provider returned an empty response.",
          502,
          "AI_OUTPUT_INVALID"
        );
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        throw new AppError(
          "AI teach provider returned invalid JSON.",
          502,
          "AI_OUTPUT_INVALID"
        );
      }

      return aiTeachResponseSchema.parse(parsed);
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        "Failed to communicate with AI teach service.",
        503,
        "AI_PROVIDER_UNAVAILABLE"
      );
    }
  }
}
