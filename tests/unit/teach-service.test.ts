import { describe, it, expect, vi } from "vitest";
import { TeachService } from "@/server/services/teach.service";
import type { ISubmissionRepository } from "@/server/repositories/submission.repository";
import type { IDiagnosisRepository } from "@/server/repositories/diagnosis.repository";
import type { ITeachProvider } from "@/lib/ai/provider.interface";
import type { AuthenticatedContext } from "@/types/auth";
import type { Submission } from "@/types/submission";
import type { Diagnosis } from "@/types/diagnosis";
import { NotFoundError, ValidationError } from "@/server/errors";

describe("TeachService Unit Tests", () => {
  const userA_Context: AuthenticatedContext = {
    userId: "usr_alice_100",
    email: "alice@codedoctor.test",
    role: "student",
    provider: "email",
  };

  const sampleSubmissionA: Submission = {
    id: "a0000000-0000-0000-0000-000000000001",
    userId: "usr_alice_100",
    language: "c",
    sourceCode: '#include <stdio.h>\nint main() {\n  int number = 10;\n  int *ptr = &number;\n  return 0;\n}',
    input: "",
    executionStatus: "completed",
    stdout: "",
    stderr: null,
    exitCode: 0,
    executionDurationMs: 10,
    memoryUsageKb: 256,
    createdAt: new Date(),
  };

  const createMockRepositories = (submissions: Submission[] = [sampleSubmissionA], diagnoses: Diagnosis[] = []) => {
    const subMap = new Map(submissions.map((s) => [s.id, s]));
    const diagMap = new Map(diagnoses.map((d) => [d.submissionId, d]));

    const submissionRepo: ISubmissionRepository = {
      create: vi.fn(),
      findById: vi.fn().mockImplementation(async (id, userId) => {
        const sub = subMap.get(id);
        return sub && sub.userId === userId ? sub : null;
      }),
      findByUserId: vi.fn(),
      updateExecutionResult: vi.fn(),
    };

    const diagnosisRepo: IDiagnosisRepository = {
      create: vi.fn(),
      findById: vi.fn(),
      findBySubmissionId: vi.fn().mockImplementation(async (subId, userId) => {
        const diag = diagMap.get(subId);
        return diag && diag.userId === userId ? diag : null;
      }),
      createHints: vi.fn(),
      findHintsByDiagnosisId: vi.fn(),
    };

    return { submissionRepo, diagnosisRepo };
  };

  const createMockTeachProvider = (): ITeachProvider => ({
    explain: vi.fn().mockResolvedValue({
      explanation: "'&number' gives the memory address of 'number'.",
      keyPoints: [
        "'&' is the address-of operator.",
        "It returns the location where the variable is stored in RAM.",
      ],
      example: "int x = 5;\nint *p = &x;",
      commonMistake: "Confusing value of variable with its address.",
    }),
  });

  it("successfully generates concise pedagogical explanation for selected code", async () => {
    const { submissionRepo, diagnosisRepo } = createMockRepositories();
    const mockProvider = createMockTeachProvider();
    const service = new TeachService(submissionRepo, diagnosisRepo, mockProvider);

    const result = await service.explainCode(userA_Context, {
      submissionId: sampleSubmissionA.id,
      language: "c",
      selectedCode: "&number",
      selectionStart: 50,
      selectionEnd: 57,
      surroundingCode: sampleSubmissionA.sourceCode,
      detailLevel: "concise",
    });

    expect(result.selectedCode).toBe("&number");
    expect(result.explanation).toContain("gives the memory address of 'number'");
    expect(result.keyPoints).toHaveLength(2);
    expect(result.detailLevel).toBe("concise");
    expect(mockProvider.explain).toHaveBeenCalledTimes(1);

    // Verify telemetry event was recorded
    const events = service.getTelemetryEvents();
    expect(events).toHaveLength(1);
    expect(events[0].userId).toBe(userA_Context.userId);
    expect(events[0].submissionId).toBe(sampleSubmissionA.id);
    expect(events[0].selectedCodeLength).toBe("&number".length);
  });

  it("successfully requests and returns deep explanation level", async () => {
    const { submissionRepo, diagnosisRepo } = createMockRepositories();
    const mockProvider = createMockTeachProvider();
    const service = new TeachService(submissionRepo, diagnosisRepo, mockProvider);

    const result = await service.explainCode(userA_Context, {
      submissionId: sampleSubmissionA.id,
      language: "c",
      selectedCode: "&number",
      selectionStart: 50,
      selectionEnd: 57,
      surroundingCode: sampleSubmissionA.sourceCode,
      detailLevel: "deep",
    });

    expect(result.detailLevel).toBe("deep");
    expect(mockProvider.explain).toHaveBeenCalledWith(
      expect.objectContaining({ detailLevel: "deep" })
    );
  });

  it("rejects unauthenticated requests at policy boundary", async () => {
    const { submissionRepo, diagnosisRepo } = createMockRepositories();
    const mockProvider = createMockTeachProvider();
    const service = new TeachService(submissionRepo, diagnosisRepo, mockProvider);

    await expect(
      service.explainCode(null as unknown as AuthenticatedContext, {
        submissionId: sampleSubmissionA.id,
        language: "c",
        selectedCode: "&number",
        selectionStart: 50,
        selectionEnd: 57,
      })
    ).rejects.toThrow("Authentication session is required");

    expect(mockProvider.explain).not.toHaveBeenCalled();
  });

  it("rejects cross-tenant submission access (IDOR Defense)", async () => {
    const { submissionRepo, diagnosisRepo } = createMockRepositories();
    const mockProvider = createMockTeachProvider();
    const service = new TeachService(submissionRepo, diagnosisRepo, mockProvider);

    const userB_Context: AuthenticatedContext = {
      userId: "usr_bob_200",
      email: "bob@codedoctor.test",
      role: "student",
      provider: "email",
    };

    await expect(
      service.explainCode(userB_Context, {
        submissionId: sampleSubmissionA.id,
        language: "c",
        selectedCode: "&number",
        selectionStart: 50,
        selectionEnd: 57,
      })
    ).rejects.toThrow(NotFoundError);

    expect(mockProvider.explain).not.toHaveBeenCalled();
  });

  it("rejects selections exceeding 2,000 characters limit", async () => {
    const { submissionRepo, diagnosisRepo } = createMockRepositories();
    const mockProvider = createMockTeachProvider();
    const service = new TeachService(submissionRepo, diagnosisRepo, mockProvider);

    const oversizedCode = "a".repeat(2001);

    await expect(
      service.explainCode(userA_Context, {
        submissionId: sampleSubmissionA.id,
        language: "c",
        selectedCode: oversizedCode,
        selectionStart: 0,
        selectionEnd: 2001,
      })
    ).rejects.toThrow(ValidationError);

    expect(mockProvider.explain).not.toHaveBeenCalled();
  });

  it("rejects empty selected code", async () => {
    const { submissionRepo, diagnosisRepo } = createMockRepositories();
    const mockProvider = createMockTeachProvider();
    const service = new TeachService(submissionRepo, diagnosisRepo, mockProvider);

    await expect(
      service.explainCode(userA_Context, {
        submissionId: sampleSubmissionA.id,
        language: "c",
        selectedCode: "   ",
        selectionStart: 0,
        selectionEnd: 3,
      })
    ).rejects.toThrow(ValidationError);

    expect(mockProvider.explain).not.toHaveBeenCalled();
  });

  it("rejects surrounding context exceeding 4,000 characters limit", async () => {
    const { submissionRepo, diagnosisRepo } = createMockRepositories();
    const mockProvider = createMockTeachProvider();
    const service = new TeachService(submissionRepo, diagnosisRepo, mockProvider);

    const oversizedSurrounding = "x".repeat(4001);

    await expect(
      service.explainCode(userA_Context, {
        submissionId: sampleSubmissionA.id,
        language: "c",
        selectedCode: "int x = 10;",
        selectionStart: 0,
        selectionEnd: 11,
        surroundingCode: oversizedSurrounding,
      })
    ).rejects.toThrow(ValidationError);

    expect(mockProvider.explain).not.toHaveBeenCalled();
  });
});
