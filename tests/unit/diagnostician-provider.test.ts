import { describe, it, expect } from "vitest";
import { MockDiagnosticianProvider } from "@/lib/ai/mock-provider";
import { aiDiagnosisResponseSchema } from "@/lib/validation";

describe("Diagnostician Provider & Schema Validation Unit Tests", () => {
  const provider = new MockDiagnosticianProvider();

  describe("MockDiagnosticianProvider Pattern Analysis", () => {
    it("detects address-of operator misconception for C scanf integer input", async () => {
      const diagnosis = await provider.diagnose({
        language: "c",
        sourceCode: `#include <stdio.h>\nint main() {\n    int count = 0;\n    scanf("%d", count);\n    return 0;\n}`,
        executionStatus: "completed",
        stdout: "",
        stderr: null,
        exitCode: 0,
      });

      expect(diagnosis.bugCategory).toBe("misunderstood_api");
      expect(diagnosis.severity).toBe("critical");
      expect(diagnosis.underlyingConcept).toBe("pointers-and-addresses");
      expect(diagnosis.rootCause).toContain("scanf expects the memory address");
      expect(diagnosis.confidence).toBeGreaterThanOrEqual(0.9);

      // Verify Misconception Model
      expect(diagnosis.misconception).toBeDefined();
      expect(diagnosis.misconception?.detected).toBe(true);
      expect(diagnosis.misconception?.concept).toBe("Variable Value vs Memory Address");
      expect(diagnosis.misconception?.confidence).toBeGreaterThan(0.8);

      // Verify Grounded Evidence
      expect(diagnosis.evidence).toBeDefined();
      expect(diagnosis.evidence?.length).toBeGreaterThan(0);
      expect(diagnosis.evidence?.[0].type).toBe("source_pattern");

      // Verify schema compliance
      const validated = aiDiagnosisResponseSchema.parse(diagnosis);
      expect(validated.bugCategory).toBe("misunderstood_api");
    });

    it("detects missing semicolon syntax error with line location evidence", async () => {
      const diagnosis = await provider.diagnose({
        language: "c",
        sourceCode: `#include <stdio.h>\nint main() {\n    int x = 10\n    return 0;\n}`,
        executionStatus: "compile_error",
        stdout: "",
        stderr: "error: expected ';' before 'return'",
        exitCode: 1,
      });

      expect(diagnosis.bugCategory).toBe("syntax_error");
      expect(diagnosis.underlyingConcept).toBe("c-syntax-rules");
      expect(diagnosis.evidence?.[0].location?.line).toBe(3);

      const validated = aiDiagnosisResponseSchema.parse(diagnosis);
      expect(validated.severity).toBe("critical");
    });

    it("detects infinite loop condition without state progression", async () => {
      const diagnosis = await provider.diagnose({
        language: "c",
        sourceCode: `#include <stdio.h>\nint main() {\n    while (1) {\n        printf("loop");\n    }\n    return 0;\n}`,
        executionStatus: "time_limit_exceeded",
        stdout: "looploop",
        stderr: null,
        exitCode: null,
      });

      expect(diagnosis.bugCategory).toBe("infinite_loop");
      expect(diagnosis.underlyingConcept).toBe("loop-termination");
      expect(diagnosis.misconception?.detected).toBe(true);
    });

    it("detects off-by-one array bounds indexing error", async () => {
      const diagnosis = await provider.diagnose({
        language: "c",
        sourceCode: `#include <stdio.h>\nint main() {\n    int arr[10];\n    for (int i = 0; i <= 10; i++) { arr[i] = i; }\n    return 0;\n}`,
        executionStatus: "runtime_error",
        stdout: "",
        stderr: "stack smashing detected",
        exitCode: 139,
      });

      expect(diagnosis.bugCategory).toBe("off_by_one");
      expect(diagnosis.underlyingConcept).toBe("array-bounds");
      expect(diagnosis.misconception?.concept).toContain("0-Indexed Array Sizing");
    });

    it("handles clean, valid code without inventing false bugs", async () => {
      const diagnosis = await provider.diagnose({
        language: "c",
        sourceCode: `#include <stdio.h>\nint main(void) {\n    printf("Hello, World!\\n");\n    return 0;\n}`,
        executionStatus: "completed",
        stdout: "Hello, World!\n",
        stderr: null,
        exitCode: 0,
      });

      expect(diagnosis.severity).toBe("pedagogical_nudge");
      expect(diagnosis.confidence).toBeGreaterThanOrEqual(0.9);
      expect(diagnosis.misconception?.detected).toBe(false);
    });
  });

  describe("Schema Validation & Quarantine Boundaries", () => {
    it("rejects untrusted AI output with confidence < 0 or > 1", () => {
      const invalidOutput = {
        bugCategory: "syntax_error",
        severity: "critical",
        rootCause: "Syntax error",
        underlyingConcept: "syntax",
        explanation: "Check your syntax",
        confidence: 1.5, // INVALID: greater than 1.0
      };

      expect(() => aiDiagnosisResponseSchema.parse(invalidOutput)).toThrow();
    });

    it("rejects untrusted AI output with invalid bug category enum value", () => {
      const invalidCategory = {
        bugCategory: "unsupported_magic_bug", // INVALID
        severity: "critical",
        rootCause: "Unknown",
        underlyingConcept: "syntax",
        explanation: "Check code",
        confidence: 0.8,
      };

      expect(() => aiDiagnosisResponseSchema.parse(invalidCategory)).toThrow();
    });

    it("rejects untrusted AI output with invalid severity level", () => {
      const invalidSeverity = {
        bugCategory: "syntax_error",
        severity: "catastrophic_emergency", // INVALID
        rootCause: "Unknown",
        underlyingConcept: "syntax",
        explanation: "Check code",
        confidence: 0.8,
      };

      expect(() => aiDiagnosisResponseSchema.parse(invalidSeverity)).toThrow();
    });
  });
});
