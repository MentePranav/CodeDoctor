import { describe, it, expect, vi } from "vitest";
import { MockTeachProvider } from "@/lib/ai/mock-teach-provider";
import { GeminiTeachProvider } from "@/lib/ai/gemini-teach-provider";
import { createTeachProvider } from "@/lib/ai";
import { aiTeachResponseSchema } from "@/lib/validation";
import { AppError } from "@/server/errors";
import type { TeachInput } from "@/lib/ai/provider.interface";

describe("Teach Me This AI Providers Unit Tests", () => {
  const sampleInputAddressOf: TeachInput = {
    language: "c",
    selectedCode: "&number",
    surroundingCode: "int number = 10;\nint *ptr = &number;",
    detailLevel: "concise",
  };

  const sampleInputPointerDereference: TeachInput = {
    language: "c",
    selectedCode: "*ptr",
    surroundingCode: "int number = 10;\nint *ptr = &number;\nint y = *ptr;",
    detailLevel: "concise",
  };

  const sampleInputScanf: TeachInput = {
    language: "c",
    selectedCode: 'scanf("%d", &age)',
    detailLevel: "concise",
  };

  const sampleInputForLoop: TeachInput = {
    language: "c",
    selectedCode: "for (int i = 0; i < n; i++)",
    detailLevel: "concise",
  };

  const sampleInputIncrement: TeachInput = {
    language: "c",
    selectedCode: "i++",
    detailLevel: "concise",
  };

  describe("MockTeachProvider", () => {
    const mockProvider = new MockTeachProvider();

    it("explains address-of operator '&' with valid Zod schema", async () => {
      const result = await mockProvider.explain(sampleInputAddressOf);

      expect(() => aiTeachResponseSchema.parse(result)).not.toThrow();
      expect(result.explanation).toContain("memory address");
      expect(result.keyPoints.length).toBeGreaterThan(0);
      expect(result.example).toBeDefined();
    });

    it("explains pointer dereference '*' with valid Zod schema", async () => {
      const result = await mockProvider.explain(sampleInputPointerDereference);

      expect(() => aiTeachResponseSchema.parse(result)).not.toThrow();
      expect(result.explanation).toContain("dereferences the pointer");
      expect(result.keyPoints.length).toBeGreaterThan(0);
    });

    it("explains scanf function with valid Zod schema", async () => {
      const result = await mockProvider.explain(sampleInputScanf);

      expect(() => aiTeachResponseSchema.parse(result)).not.toThrow();
      expect(result.explanation).toContain("scanf");
      expect(result.keyPoints.length).toBeGreaterThan(0);
    });

    it("explains for loop components with valid Zod schema", async () => {
      const result = await mockProvider.explain(sampleInputForLoop);

      expect(() => aiTeachResponseSchema.parse(result)).not.toThrow();
      expect(result.explanation).toContain("for loop");
      expect(result.keyPoints.length).toBeGreaterThan(0);
    });

    it("explains increment operator 'i++' with valid Zod schema", async () => {
      const result = await mockProvider.explain(sampleInputIncrement);

      expect(() => aiTeachResponseSchema.parse(result)).not.toThrow();
      expect(result.explanation).toContain("adds 1");
    });

    it("supports 'deep' detail level with expanded explanations", async () => {
      const result = await mockProvider.explain({
        ...sampleInputAddressOf,
        detailLevel: "deep",
      });

      expect(() => aiTeachResponseSchema.parse(result)).not.toThrow();
      expect(result.explanation.length).toBeGreaterThan(50);
    });
  });

  describe("GeminiTeachProvider", () => {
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
                      explanation:
                        "The '&' operator in C returns the memory address of the specified variable.",
                      keyPoints: [
                        "'&' is the address-of operator.",
                        "Yields the RAM address of the operand.",
                      ],
                      example: "int x = 10;\nint *p = &x;",
                      commonMistake: "Confusing variable address with value.",
                    }),
                  },
                ],
              },
            },
          ],
        }),
      });

      global.fetch = mockFetch;

      const provider = new GeminiTeachProvider("mock-valid-api-key-12345");
      const response = await provider.explain(sampleInputAddressOf);

      expect(response.explanation).toContain("memory address");
      expect(response.keyPoints).toHaveLength(2);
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
                    text: "Here is an explanation in markdown without JSON format.",
                  },
                ],
              },
            },
          ],
        }),
      });

      global.fetch = mockFetch;

      const provider = new GeminiTeachProvider("mock-valid-api-key-12345");
      await expect(provider.explain(sampleInputAddressOf)).rejects.toThrow(
        AppError
      );
    });

    it("rejects invalid schema with missing required fields with AppError", async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      // missing explanation & keyPoints
                      example: "some example",
                    }),
                  },
                ],
              },
            },
          ],
        }),
      });

      global.fetch = mockFetch;

      const provider = new GeminiTeachProvider("mock-valid-api-key-12345");
      await expect(provider.explain(sampleInputAddressOf)).rejects.toThrow(
        AppError
      );
    });
  });

  describe("createTeachProvider Factory", () => {
    it("returns MockTeachProvider when GEMINI_API_KEY is not set", () => {
      const originalKey = process.env.GEMINI_API_KEY;
      delete process.env.GEMINI_API_KEY;

      const provider = createTeachProvider();
      expect(provider).toBeInstanceOf(MockTeachProvider);

      if (originalKey) {
        process.env.GEMINI_API_KEY = originalKey;
      }
    });
  });
});
