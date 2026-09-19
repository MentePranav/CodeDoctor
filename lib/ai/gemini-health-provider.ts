import type { ICodeHealthProvider, CodeHealthInput } from "./provider.interface";
import type { AICodeHealthResponse } from "@/lib/validation/health.schema";
import { aiCodeHealthResponseSchema } from "@/lib/validation/health.schema";
import { AppError } from "@/server/errors";
import {
  CODEDOCTOR_HEALTH_SYSTEM_INSTRUCTION,
  buildHealthUserPrompt,
} from "./prompts";

export class GeminiHealthProvider implements ICodeHealthProvider {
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

  async generateHealthAnalysis(input: CodeHealthInput): Promise<AICodeHealthResponse> {
    if (!this.isConfigured()) {
      throw new AppError(
        "AI health provider credentials are not configured in this environment.",
        503,
        "AI_PROVIDER_UNAVAILABLE"
      );
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${this.modelName}:generateContent?key=${encodeURIComponent(
      this.apiKey
    )}`;

    const userPrompt = buildHealthUserPrompt(input);

    const requestPayload = {
      systemInstruction: {
        parts: [{ text: CODEDOCTOR_HEALTH_SYSTEM_INSTRUCTION }],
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
          "AI health provider returned an empty response.",
          502,
          "AI_OUTPUT_INVALID"
        );
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        throw new AppError(
          "AI health provider returned invalid JSON.",
          502,
          "AI_OUTPUT_INVALID"
        );
      }

      return aiCodeHealthResponseSchema.parse(parsed);
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        "Failed to communicate with AI health analysis service.",
        503,
        "AI_PROVIDER_UNAVAILABLE"
      );
    }
  }
}
