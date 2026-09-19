import { describe, it, expect } from "vitest";
import { MockHintProvider } from "@/lib/ai/mock-hint-provider";
import { aiHintResponseSchema, aiSolutionRevealResponseSchema } from "@/lib/validation";
import type { Diagnosis } from "@/types/diagnosis";

describe("MockHintProvider Unit Tests", () => {
  const provider = new MockHintProvider();

  const sampleDiagnosis: Diagnosis = {
    id: "diag_101",
    submissionId: "sub_101",
    userId: "usr_101",
    bugCategory: "misunderstood_api",
    severity: "critical",
    rootCause: "scanf expects address (&x) for %d",
    underlyingConcept: "pointers-and-addresses",
    explanation: "Pass address to scanf",
    confidence: 0.95,
    createdAt: new Date(),
  };

  it("generates progressive hints from Level 1 to Level 4 for scanf bug", async () => {
    const code = '#include <stdio.h>\nint main() { int number; scanf("%d", number); return 0; }';

    const hint1 = await provider.generateHint({
      language: "c",
      sourceCode: code,
      diagnosis: sampleDiagnosis,
      requestedLevel: 1,
    });
    expect(hint1.level).toBe(1);
    expect(hint1.content).toContain("Think about what scanf needs");
    expect(aiHintResponseSchema.safeParse(hint1).success).toBe(true);

    const hint2 = await provider.generateHint({
      language: "c",
      sourceCode: code,
      diagnosis: sampleDiagnosis,
      requestedLevel: 2,
    });
    expect(hint2.level).toBe(2);
    expect(hint2.content).toContain("memory location (address)");
    expect(aiHintResponseSchema.safeParse(hint2).success).toBe(true);

    const hint3 = await provider.generateHint({
      language: "c",
      sourceCode: code,
      diagnosis: sampleDiagnosis,
      requestedLevel: 3,
    });
    expect(hint3.level).toBe(3);
    expect(hint3.content).toContain("What operator in C");
    expect(aiHintResponseSchema.safeParse(hint3).success).toBe(true);

    const hint4 = await provider.generateHint({
      language: "c",
      sourceCode: code,
      diagnosis: sampleDiagnosis,
      requestedLevel: 4,
    });
    expect(hint4.level).toBe(4);
    expect(hint4.content).toContain("address-of operator '&'");
    expect(aiHintResponseSchema.safeParse(hint4).success).toBe(true);
  });

  it("prevents solution leakage: Hints 1-3 do not contain verbatim replacement solution code", async () => {
    const code = '#include <stdio.h>\nint main() { int number; scanf("%d", number); return 0; }';
    const solution = await provider.generateSolution({
      language: "c",
      sourceCode: code,
      diagnosis: sampleDiagnosis,
    });

    const expectedFix = 'scanf("%d", &number)';

    const hint1 = await provider.generateHint({
      language: "c",
      sourceCode: code,
      diagnosis: sampleDiagnosis,
      requestedLevel: 1,
    });
    expect(hint1.content).not.toContain(expectedFix);

    const hint2 = await provider.generateHint({
      language: "c",
      sourceCode: code,
      diagnosis: sampleDiagnosis,
      requestedLevel: 2,
    });
    expect(hint2.content).not.toContain(expectedFix);

    const hint3 = await provider.generateHint({
      language: "c",
      sourceCode: code,
      diagnosis: sampleDiagnosis,
      requestedLevel: 3,
    });
    expect(hint3.content).not.toContain(expectedFix);

    // Verify solution itself is valid and contains fix
    expect(solution.solutionCode).toContain(expectedFix);
    expect(aiSolutionRevealResponseSchema.safeParse(solution).success).toBe(true);
  });

  it("generates progressive hints and solution for missing semicolon", async () => {
    const code = '#include <stdio.h>\nint main() {\n  int x = 10\n  return 0;\n}';
    const semicolonDiagnosis: Diagnosis = {
      ...sampleDiagnosis,
      bugCategory: "syntax_error",
      rootCause: "Missing semicolon",
      underlyingConcept: "c-syntax-rules",
    };

    const hint1 = await provider.generateHint({
      language: "c",
      sourceCode: code,
      diagnosis: semicolonDiagnosis,
      requestedLevel: 1,
    });
    expect(hint1.content).toContain("statements are terminated");

    const solution = await provider.generateSolution({
      language: "c",
      sourceCode: code,
      diagnosis: semicolonDiagnosis,
    });
    expect(solution.solutionCode).toContain("int x = 10;");
    expect(solution.explanation).toContain("semicolon");
  });

  it("generates progressive hints for infinite loop", async () => {
    const code = '#include <stdio.h>\nint main() {\n  while(1) { printf("hi"); }\n  return 0;\n}';
    const loopDiagnosis: Diagnosis = {
      ...sampleDiagnosis,
      bugCategory: "infinite_loop",
      underlyingConcept: "loop-termination",
    };

    const hint1 = await provider.generateHint({
      language: "c",
      sourceCode: code,
      diagnosis: loopDiagnosis,
      requestedLevel: 1,
    });
    expect(hint1.content).toContain("condition causes this loop to stop");
  });
});
