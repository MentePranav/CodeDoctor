import { describe, it, expect } from "vitest";
import {
  createSubmissionSchema,
  aiDiagnosisResponseSchema,
  unlockHintRequestSchema,
} from "@/lib/validation";
import { EXECUTION_CONSTRAINTS } from "@/config/constants";

describe("Runtime Validation Layer (Zod)", () => {
  describe("Submission Schema Validation", () => {
    it("accepts valid submission payload", () => {
      const validPayload = {
        language: "python",
        sourceCode: "def add(a, b):\n    return a + b",
        input: "1 2",
      };

      const result = createSubmissionSchema.safeParse(validPayload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.language).toBe("python");
      }
    });

    it("rejects unsupported language", () => {
      const invalidPayload = {
        language: "brainfuck",
        sourceCode: "++++++++",
      };

      const result = createSubmissionSchema.safeParse(invalidPayload);
      expect(result.success).toBe(false);
    });

    it("rejects empty source code", () => {
      const emptyCodePayload = {
        language: "python",
        sourceCode: "",
      };

      const result = createSubmissionSchema.safeParse(emptyCodePayload);
      expect(result.success).toBe(false);
    });

    it("rejects oversized source code exceeding maximum byte limits", () => {
      const oversizedCode = "a".repeat(EXECUTION_CONSTRAINTS.MAX_SOURCE_CODE_BYTES + 100);
      const oversizedPayload = {
        language: "python",
        sourceCode: oversizedCode,
      };

      const result = createSubmissionSchema.safeParse(oversizedPayload);
      expect(result.success).toBe(false);
    });
  });

  describe("Untrusted AI Diagnosis Response Validation", () => {
    it("accepts valid structured AI diagnostic response", () => {
      const validAIResponse = {
        bugCategory: "off_by_one",
        severity: "warning",
        rootCause: "Loop terminates before visiting the final array index",
        underlyingConcept: "array-indexing",
        explanation: "Check the loop termination condition i < n versus i <= n.",
        confidence: 0.95,
      };

      const result = aiDiagnosisResponseSchema.safeParse(validAIResponse);
      expect(result.success).toBe(true);
    });

    it("rejects invalid bug categories in AI response", () => {
      const invalidCategoryResponse = {
        bugCategory: "unrecognized_category_hallucination",
        severity: "warning",
        rootCause: "Invalid",
        underlyingConcept: "logic",
        explanation: "Test",
        confidence: 0.8,
      };

      const result = aiDiagnosisResponseSchema.safeParse(invalidCategoryResponse);
      expect(result.success).toBe(false);
    });

    it("rejects out-of-range confidence scores", () => {
      const invalidConfidenceResponse = {
        bugCategory: "logic_flaw",
        severity: "critical",
        rootCause: "Infinite recursion",
        underlyingConcept: "recursion",
        explanation: "Missing base case",
        confidence: 1.5, // Invalid (> 1.0)
      };

      const result = aiDiagnosisResponseSchema.safeParse(invalidConfidenceResponse);
      expect(result.success).toBe(false);
    });
  });

  describe("Hint Request Validation", () => {
    it("rejects non-UUID diagnosis ID", () => {
      const invalidHintReq = {
        diagnosisId: "not-a-uuid-1234",
        hintLevel: 1,
      };

      const result = unlockHintRequestSchema.safeParse(invalidHintReq);
      expect(result.success).toBe(false);
    });
  });
});
