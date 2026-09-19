import { describe, it, expect, vi } from "vitest";
import { MockHealthProvider } from "@/lib/ai/mock-health-provider";
import { GeminiHealthProvider } from "@/lib/ai/gemini-health-provider";
import { createCodeHealthProvider } from "@/lib/ai";
import { aiCodeHealthResponseSchema } from "@/lib/validation";
import { AppError } from "@/server/errors";
import type { CodeHealthInput } from "@/lib/ai/provider.interface";

describe("Code Health AI Providers Unit Tests", () => {
  const sampleInputClean: CodeHealthInput = {
    sourceCode: '#include <stdio.h>\nint main() { printf("Hello!\\n"); return 0; }',
    language: "c",
    stdout: "Hello!\n",
    exitCode: 0,
    executionStatus: "completed",
  };

  const sampleInputScanfBug: CodeHealthInput = {
    sourceCode: '#include <stdio.h>\nint main() { int x; scanf("%d", x); return 0; }',
    language: "c",
    stderr: "format '%d' expects argument of type 'int *', but argument 2 has type 'int'",
    exitCode: 0,
    executionStatus: "completed",
  };

  const sampleInputMissingSemicolon: CodeHealthInput = {
    sourceCode: '#include <stdio.h>\nint main() { int x = 5 return 0; }',
    language: "c",
    stderr: "error: expected ';' before 'return'",
    exitCode: 1,
    executionStatus: "compile_error",
  };

  describe("MockHealthProvider", () => {
    const mockProvider = new MockHealthProvider();

    it("evaluates clean code with HEALTHY dimensions conforming to Zod schema", async () => {
      const result = await mockProvider.generateHealthAnalysis(sampleInputClean);

      expect(() => aiCodeHealthResponseSchema.parse(result)).not.toThrow();
      expect(result.readabilityStatus).toBe("HEALTHY");
      expect(result.efficiencyStatus).toBe("HEALTHY");
      expect(result.logicConcern?.detected).toBe(false);
      expect(result.memoryConcern?.detected).toBe(false);
    });

    it("detects scanf address-of bug and flags memory and logic concerns", async () => {
      const result = await mockProvider.generateHealthAnalysis(sampleInputScanfBug);

      expect(() => aiCodeHealthResponseSchema.parse(result)).not.toThrow();
      expect(result.memoryConcern?.detected).toBe(true);
      expect(result.memoryConcern?.severity).toBe("error");
      expect(result.logicConcern?.detected).toBe(true);
      expect(result.recommendations[0]).toContain("&x");
    });

    it("detects syntax error with missing semicolon and flags readability as WARNING", async () => {
      const result = await mockProvider.generateHealthAnalysis(sampleInputMissingSemicolon);

      expect(() => aiCodeHealthResponseSchema.parse(result)).not.toThrow();
      expect(result.readabilityStatus).toBe("WARNING");
    });
  });

  describe("GeminiHealthProvider", () => {
    it("successfully parses valid Gemini JSON response through schema quarantine", async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      readabilityStatus: "HEALTHY",
                      readabilitySummary: "Clean formatting and style.",
                      readabilityObservations: ["Good indentation"],
                      efficiencyStatus: "HEALTHY",
                      efficiencySummary: "Optimal complexity.",
                      efficiencyObservations: ["Linear complexity"],
                      logicConcern: { detected: false },
                      memoryConcern: { detected: false },
                      recommendations: ["Code is healthy."],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      });

      global.fetch = mockFetch;

      const provider = new GeminiHealthProvider("mock-valid-api-key-12345");
      const response = await provider.generateHealthAnalysis(sampleInputClean);

      expect(response.readabilityStatus).toBe("HEALTHY");
      expect(response.efficiencyStatus).toBe("HEALTHY");
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it("rejects invalid non-JSON output from Gemini with AppError", async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: "I am an AI assistant and here is plain text without json.",
                  },
                ],
              },
            },
          ],
        }),
      });

      global.fetch = mockFetch;

      const provider = new GeminiHealthProvider("mock-valid-api-key-12345");
      await expect(
        provider.generateHealthAnalysis(sampleInputClean)
      ).rejects.toThrow(AppError);
    });

    it("rejects invalid schema missing fields from Gemini with AppError", async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      readabilityStatus: "HEALTHY",
                      // Missing required fields
                    }),
                  },
                ],
              },
            },
          ],
        }),
      });

      global.fetch = mockFetch;

      const provider = new GeminiHealthProvider("mock-valid-api-key-12345");
      await expect(
        provider.generateHealthAnalysis(sampleInputClean)
      ).rejects.toThrow(AppError);
    });
  });

  describe("createCodeHealthProvider Factory", () => {
    it("returns MockHealthProvider when GEMINI_API_KEY is not set", () => {
      const originalKey = process.env.GEMINI_API_KEY;
      delete process.env.GEMINI_API_KEY;

      const provider = createCodeHealthProvider();
      expect(provider).toBeInstanceOf(MockHealthProvider);

      if (originalKey) {
        process.env.GEMINI_API_KEY = originalKey;
      }
    });
  });
});
