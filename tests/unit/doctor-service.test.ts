import { describe, it, expect, vi } from "vitest";
import { DoctorService } from "@/server/services/doctor.service";
import type { IDiagnosisRepository } from "@/server/repositories/diagnosis.repository";
import type { ISubmissionRepository } from "@/server/repositories/submission.repository";
import type { IDiagnosticianProvider } from "@/lib/ai/provider.interface";
import type { AuthenticatedContext } from "@/types/auth";
import type { Submission } from "@/types/submission";
import type { Diagnosis } from "@/types/diagnosis";
import { NotFoundError } from "@/server/errors";

describe("DoctorService Unit Tests", () => {
  const userA_Context: AuthenticatedContext = {
    userId: "usr_alice_100",
    email: "alice@codedoctor.test",
    role: "student",
    provider: "email",
  };

  const sampleSubmissionA: Submission = {
    id: "sub_uuid_alice_1",
    userId: "usr_alice_100",
    language: "c",
    sourceCode: '#include <stdio.h>\nint main() { scanf("%d", x); return 0; }',
    input: "",
    executionStatus: "completed",
    stdout: null,
    stderr: null,
    exitCode: 0,
    executionDurationMs: 15,
    memoryUsageKb: 512,
    createdAt: new Date(),
  };

  const createMockRepositories = () => {
    const submissions = new Map<string, Submission>([[sampleSubmissionA.id, sampleSubmissionA]]);
    const diagnoses = new Map<string, Diagnosis>();

    const submissionRepo: ISubmissionRepository = {
      create: vi.fn(),
      findById: vi.fn().mockImplementation(async (id, userId) => {
        const sub = submissions.get(id);
        return sub && sub.userId === userId ? sub : null;
      }),
      findByUserId: vi.fn(),
      updateExecutionResult: vi.fn(),
    };

    const diagnosisRepo: IDiagnosisRepository = {
      findById: vi.fn().mockImplementation(async (id, userId) => {
        const diag = diagnoses.get(id);
        return diag && diag.userId === userId ? diag : null;
      }),
      findBySubmissionId: vi.fn().mockImplementation(async (submissionId, userId) => {
        for (const diag of diagnoses.values()) {
          if (diag.submissionId === submissionId && diag.userId === userId) {
            return diag;
          }
        }
        return null;
      }),
      create: vi.fn().mockImplementation(async (data) => {
        const id = `diag_${Date.now()}`;
        const row: Diagnosis = {
          id,
          submissionId: data.submissionId,
          userId: data.userId,
          bugCategory: data.bugCategory,
          severity: data.severity,
          rootCause: data.rootCause,
          underlyingConcept: data.underlyingConcept,
          explanation: data.explanation,
          confidence: data.confidence,
          misconception: data.misconception,
          evidence: data.evidence,
          healthReport: data.healthReport,
          createdAt: new Date(),
        };
        diagnoses.set(id, row);
        return row;
      }),
      createHints: vi.fn(),
      findHintsByDiagnosisId: vi.fn(),
    };

    return { submissionRepo, diagnosisRepo, submissions, diagnoses };
  };

  it("successfully generates and persists structured diagnosis for user submission", async () => {
    const { submissionRepo, diagnosisRepo } = createMockRepositories();
    const mockProvider: IDiagnosticianProvider = {
      diagnose: vi.fn().mockResolvedValue({
        bugCategory: "misunderstood_api",
        severity: "critical",
        rootCause: "scanf expects pointer &x",
        underlyingConcept: "pointers-and-addresses",
        explanation: "Pass &x to scanf instead of x.",
        confidence: 0.95,
        misconception: {
          detected: true,
          concept: "Address vs Value",
          confidence: 0.9,
        },
      }),
    };

    const service = new DoctorService(diagnosisRepo, submissionRepo, mockProvider);

    const diagnosis = await service.getDiagnosisForSubmission(userA_Context, sampleSubmissionA.id);

    expect(diagnosis.submissionId).toBe(sampleSubmissionA.id);
    expect(diagnosis.userId).toBe(userA_Context.userId);
    expect(diagnosis.bugCategory).toBe("misunderstood_api");
    expect(diagnosis.underlyingConcept).toBe("pointers-and-addresses");
    expect(diagnosis.misconception?.concept).toBe("Address vs Value");

    expect(mockProvider.diagnose).toHaveBeenCalledTimes(1);
    expect(diagnosisRepo.create).toHaveBeenCalledTimes(1);
  });

  it("returns cached diagnosis without re-invoking AI provider on repeated calls", async () => {
    const { submissionRepo, diagnosisRepo } = createMockRepositories();
    const mockProvider: IDiagnosticianProvider = {
      diagnose: vi.fn().mockResolvedValue({
        bugCategory: "syntax_error",
        severity: "critical",
        rootCause: "Syntax error",
        underlyingConcept: "syntax",
        explanation: "Fix syntax",
        confidence: 0.99,
      }),
    };

    const service = new DoctorService(diagnosisRepo, submissionRepo, mockProvider);

    // First call: generates diagnosis via AI
    const diag1 = await service.getDiagnosisForSubmission(userA_Context, sampleSubmissionA.id);
    // Second call: returns cached diagnosis from repository
    const diag2 = await service.getDiagnosisForSubmission(userA_Context, sampleSubmissionA.id);

    expect(diag1.id).toBe(diag2.id);
    expect(mockProvider.diagnose).toHaveBeenCalledTimes(1); // Provider called only once
  });

  it("rejects diagnosis request when submission is owned by another user (Cross-Tenant Rejection)", async () => {
    const { submissionRepo, diagnosisRepo } = createMockRepositories();
    const userB_Context: AuthenticatedContext = {
      userId: "usr_bob_200", // Bob attempting to diagnose Alice's submission
      email: "bob@codedoctor.test",
      role: "student",
      provider: "email",
    };

    const mockProvider: IDiagnosticianProvider = {
      diagnose: vi.fn(),
    };

    const service = new DoctorService(diagnosisRepo, submissionRepo, mockProvider);

    await expect(
      service.getDiagnosisForSubmission(userB_Context, sampleSubmissionA.id)
    ).rejects.toThrow(NotFoundError);

    // Ensure AI provider was NEVER called for unauthorized access attempt
    expect(mockProvider.diagnose).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated diagnosis requests at authorization policy boundary", async () => {
    const { submissionRepo, diagnosisRepo } = createMockRepositories();
    const service = new DoctorService(diagnosisRepo, submissionRepo);

    await expect(
      service.getDiagnosisForSubmission(null as unknown as AuthenticatedContext, sampleSubmissionA.id)
    ).rejects.toThrow("Authentication session is required");
  });
});
