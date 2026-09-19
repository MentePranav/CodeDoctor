import { describe, it, expect, vi } from "vitest";
import { HintService } from "@/server/services/hint.service";
import type { IHintRepository } from "@/server/repositories/hint.repository";
import type { IDiagnosisRepository } from "@/server/repositories/diagnosis.repository";
import type { ISubmissionRepository } from "@/server/repositories/submission.repository";
import type { IHintProvider } from "@/lib/ai/provider.interface";
import type { AuthenticatedContext } from "@/types/auth";
import type { Submission } from "@/types/submission";
import type { Diagnosis } from "@/types/diagnosis";
import type { Hint } from "@/types/hint";
import { AppError, NotFoundError, UnauthorizedError } from "@/server/errors";

describe("HintService Unit Tests", () => {
  const userA: AuthenticatedContext = {
    userId: "usr_alice_100",
    email: "alice@codedoctor.test",
    role: "student",
    provider: "email",
  };

  const userB: AuthenticatedContext = {
    userId: "usr_bob_200",
    email: "bob@codedoctor.test",
    role: "student",
    provider: "email",
  };

  const sampleSubmissionA: Submission = {
    id: "sub_100",
    userId: "usr_alice_100",
    language: "c",
    sourceCode: '#include <stdio.h>\nint main() { int x; scanf("%d", x); return 0; }',
    input: "",
    executionStatus: "completed",
    stdout: "",
    stderr: "",
    exitCode: 0,
    executionDurationMs: 15,
    memoryUsageKb: 512,
    createdAt: new Date(),
  };

  const sampleDiagnosisA: Diagnosis = {
    id: "diag_100",
    submissionId: "sub_100",
    userId: "usr_alice_100",
    bugCategory: "misunderstood_api",
    severity: "critical",
    rootCause: "scanf needs address (&x)",
    underlyingConcept: "pointers-and-addresses",
    explanation: "Pass memory address",
    confidence: 0.95,
    createdAt: new Date(),
  };

  const createMockRepositories = (initialHints: Hint[] = []) => {
    const hintsMap = new Map<string, Hint>();
    initialHints.forEach((h) => hintsMap.set(`${h.diagnosisId}_${h.hintLevel}`, h));

    const hintRepo: IHintRepository = {
      findByDiagnosisId: vi.fn(async (diagnosisId: string, userId: string) => {
        return Array.from(hintsMap.values()).filter(
          (h) => h.diagnosisId === diagnosisId && h.userId === userId
        );
      }),
      findByDiagnosisAndLevel: vi.fn(async (diagnosisId: string, level: number, userId: string) => {
        const found = hintsMap.get(`${diagnosisId}_${level}`);
        return found && found.userId === userId ? found : null;
      }),
      create: vi.fn(async (hintData) => {
        const newHint: Hint = {
          ...hintData,
          id: `hint_${Date.now()}_${Math.random()}`,
          createdAt: new Date(),
        };
        hintsMap.set(`${newHint.diagnosisId}_${newHint.hintLevel}`, newHint);
        return newHint;
      }),
    };

    const diagnosisRepo: IDiagnosisRepository = {
      findById: vi.fn(async (id: string, userId: string) => {
        if (id === sampleDiagnosisA.id && sampleDiagnosisA.userId === userId) {
          return sampleDiagnosisA;
        }
        return null;
      }),
      findBySubmissionId: vi.fn(async () => null),
      create: vi.fn(async () => sampleDiagnosisA),
      createHints: vi.fn(async () => []),
      findHintsByDiagnosisId: vi.fn(async () => []),
    };

    const submissionRepo: ISubmissionRepository = {
      findById: vi.fn(async (id: string, userId: string) => {
        if (id === sampleSubmissionA.id && sampleSubmissionA.userId === userId) {
          return sampleSubmissionA;
        }
        return null;
      }),
      findByUserId: vi.fn(async () => [sampleSubmissionA]),
      create: vi.fn(async () => sampleSubmissionA),
      updateExecutionResult: vi.fn(async () => sampleSubmissionA),
    };

    const hintProvider: IHintProvider = {
      generateHint: vi.fn(async (input) => ({
        level: input.requestedLevel,
        content: `Generated hint for Level ${input.requestedLevel} on ${input.diagnosis.underlyingConcept}`,
        concept: input.diagnosis.underlyingConcept,
      })),
      generateSolution: vi.fn(async (input) => ({
        solutionCode: 'scanf("%d", &x);',
        explanation: "Pass the address of x using &x operator.",
        concept: input.diagnosis.underlyingConcept,
      })),
    };

    return { hintRepo, diagnosisRepo, submissionRepo, hintProvider, hintsMap };
  };

  it("throws UnauthorizedError when authContext is invalid", async () => {
    const { hintRepo, diagnosisRepo, submissionRepo, hintProvider } = createMockRepositories();
    const service = new HintService(hintRepo, diagnosisRepo, submissionRepo, hintProvider);

    await expect(
      service.requestHint({} as AuthenticatedContext, "diag_100", 1)
    ).rejects.toThrow(UnauthorizedError);
  });

  it("rejects access when diagnosis does not belong to the user", async () => {
    const { hintRepo, diagnosisRepo, submissionRepo, hintProvider } = createMockRepositories();
    const service = new HintService(hintRepo, diagnosisRepo, submissionRepo, hintProvider);

    // User B attempts to access User A's diagnosis
    await expect(
      service.requestHint(userB, sampleDiagnosisA.id, 1)
    ).rejects.toThrow(NotFoundError);
  });

  it("enforces sequential progression: Allows Level 1 then Level 2", async () => {
    const { hintRepo, diagnosisRepo, submissionRepo, hintProvider } = createMockRepositories();
    const service = new HintService(hintRepo, diagnosisRepo, submissionRepo, hintProvider);

    // 1. Request Level 1 -> Success
    const hint1 = await service.requestHint(userA, sampleDiagnosisA.id, 1);
    expect(hint1.hintLevel).toBe(1);
    expect(hintProvider.generateHint).toHaveBeenCalledTimes(1);

    // 2. Request Level 2 -> Success
    const hint2 = await service.requestHint(userA, sampleDiagnosisA.id, 2);
    expect(hint2.hintLevel).toBe(2);
    expect(hintProvider.generateHint).toHaveBeenCalledTimes(2);
  });

  it("rejects level skipping: Requesting Level 3 when only Level 1 is unlocked throws HINT_SEQUENCE_VIOLATION (409)", async () => {
    const { hintRepo, diagnosisRepo, submissionRepo, hintProvider } = createMockRepositories();
    const service = new HintService(hintRepo, diagnosisRepo, submissionRepo, hintProvider);

    // Unlock Level 1
    await service.requestHint(userA, sampleDiagnosisA.id, 1);

    // Attempt to skip directly to Level 3
    await expect(
      service.requestHint(userA, sampleDiagnosisA.id, 3)
    ).rejects.toThrow(AppError);

    try {
      await service.requestHint(userA, sampleDiagnosisA.id, 3);
    } catch (err: unknown) {
      const appErr = err as AppError;
      expect(appErr.statusCode).toBe(409);
      expect(appErr.code).toBe("HINT_SEQUENCE_VIOLATION");
    }
  });

  it("ensures idempotency: Re-requesting an already unlocked hint level returns cached hint without calling AI provider", async () => {
    const { hintRepo, diagnosisRepo, submissionRepo, hintProvider } = createMockRepositories();
    const service = new HintService(hintRepo, diagnosisRepo, submissionRepo, hintProvider);

    // 1. First request for Level 1
    const hintFirst = await service.requestHint(userA, sampleDiagnosisA.id, 1);
    expect(hintProvider.generateHint).toHaveBeenCalledTimes(1);

    // 2. Re-request Level 1
    const hintSecond = await service.requestHint(userA, sampleDiagnosisA.id, 1);
    expect(hintSecond.id).toBe(hintFirst.id);
    expect(hintSecond.hintText).toBe(hintFirst.hintText);
    expect(hintProvider.generateHint).toHaveBeenCalledTimes(1); // Provider NOT called again!
  });

  it("handles solution reveal and preserves idempotency on repeated calls", async () => {
    const { hintRepo, diagnosisRepo, submissionRepo, hintProvider } = createMockRepositories();
    const service = new HintService(hintRepo, diagnosisRepo, submissionRepo, hintProvider);

    // 1. First reveal
    const sol1 = await service.revealSolution(userA, sampleDiagnosisA.id);
    expect(sol1.solutionCode).toContain("scanf");
    expect(hintProvider.generateSolution).toHaveBeenCalledTimes(1);

    // 2. Repeated reveal
    const sol2 = await service.revealSolution(userA, sampleDiagnosisA.id);
    expect(sol2.solutionCode).toBe(sol1.solutionCode);
    expect(hintProvider.generateSolution).toHaveBeenCalledTimes(1); // Provider NOT called again!
  });

  it("returns full hint state via getHintState", async () => {
    const { hintRepo, diagnosisRepo, submissionRepo, hintProvider } = createMockRepositories();
    const service = new HintService(hintRepo, diagnosisRepo, submissionRepo, hintProvider);

    await service.requestHint(userA, sampleDiagnosisA.id, 1);
    await service.requestHint(userA, sampleDiagnosisA.id, 2);

    const state = await service.getHintState(userA, sampleDiagnosisA.id);
    expect(state.currentMaxLevel).toBe(2);
    expect(state.unlockedLevels).toEqual([1, 2]);
    expect(state.hints.length).toBe(2);
    expect(state.solutionRevealed).toBe(false);
  });
});
