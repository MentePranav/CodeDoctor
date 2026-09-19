import { describe, it, expect, vi } from "vitest";
import { CodeHealthService } from "@/server/services/code-health.service";
import type { ISubmissionRepository } from "@/server/repositories/submission.repository";
import type { IDiagnosisRepository } from "@/server/repositories/diagnosis.repository";
import type { ICodeHealthProvider } from "@/lib/ai/provider.interface";
import type { AuthenticatedContext } from "@/types/auth";
import type { Submission } from "@/types/submission";
import type { Diagnosis } from "@/types/diagnosis";
import { NotFoundError } from "@/server/errors";

describe("CodeHealthService & Calculation Unit Tests", () => {
  const userA_Context: AuthenticatedContext = {
    userId: "usr_alice_100",
    email: "alice@codedoctor.test",
    role: "student",
    provider: "email",
  };

  const cleanSubmission: Submission = {
    id: "a0000000-0000-0000-0000-000000000001",
    userId: "usr_alice_100",
    language: "c",
    sourceCode: '#include <stdio.h>\nint main() { printf("Hello, World!\\n"); return 0; }',
    input: "",
    executionStatus: "completed",
    stdout: "Hello, World!\n",
    stderr: null,
    exitCode: 0,
    executionDurationMs: 12,
    memoryUsageKb: 256,
    createdAt: new Date(),
  };

  const compilerErrorSubmission: Submission = {
    id: "a0000000-0000-0000-0000-000000000002",
    userId: "usr_alice_100",
    language: "c",
    sourceCode: '#include <stdio.h>\nint main() { int x = 10 return 0; }',
    input: "",
    executionStatus: "compile_error",
    stdout: null,
    stderr: "main.c:2:26: error: expected ';' before 'return'",
    exitCode: 1,
    executionDurationMs: null,
    memoryUsageKb: null,
    createdAt: new Date(),
  };

  const runtimeCrashSubmission: Submission = {
    id: "a0000000-0000-0000-0000-000000000003",
    userId: "usr_alice_100",
    language: "c",
    sourceCode: '#include <stdio.h>\nint main() { int *p = NULL; *p = 42; return 0; }',
    input: "",
    executionStatus: "runtime_error",
    stdout: null,
    stderr: "Segmentation fault (core dumped)",
    exitCode: 139,
    executionDurationMs: 5,
    memoryUsageKb: 128,
    createdAt: new Date(),
  };

  const timeoutSubmission: Submission = {
    id: "a0000000-0000-0000-0000-000000000004",
    userId: "usr_alice_100",
    language: "c",
    sourceCode: '#include <stdio.h>\nint main() { while(1); return 0; }',
    input: "",
    executionStatus: "time_limit_exceeded",
    stdout: null,
    stderr: "Execution timed out after 5000ms",
    exitCode: null,
    executionDurationMs: 5000,
    memoryUsageKb: 256,
    createdAt: new Date(),
  };

  const createMockRepo = (submissions: Submission[]) => {
    const subMap = new Map(submissions.map((s) => [s.id, s]));
    const repo: ISubmissionRepository = {
      create: vi.fn(),
      findById: vi.fn().mockImplementation(async (id, userId) => {
        const sub = subMap.get(id);
        return sub && sub.userId === userId ? sub : null;
      }),
      findByUserId: vi.fn(),
      updateExecutionResult: vi.fn(),
    };
    return repo;
  };

  const createMockDiagnosisRepo = (diagnoses: Diagnosis[] = []): IDiagnosisRepository => {
    const diagMap = new Map(diagnoses.map((d) => [d.submissionId, d]));
    return {
      create: vi.fn(),
      findById: vi.fn(),
      findBySubmissionId: vi.fn().mockImplementation(async (subId, userId) => {
        const diag = diagMap.get(subId);
        return diag && diag.userId === userId ? diag : null;
      }),
      createHints: vi.fn(),
      findHintsByDiagnosisId: vi.fn(),
    };
  };

  const createMockProvider = (): ICodeHealthProvider => ({
    generateHealthAnalysis: vi.fn().mockResolvedValue({
      readabilityStatus: "HEALTHY",
      readabilitySummary: "Clean formatting and style.",
      readabilityObservations: ["Meaningful variable names"],
      efficiencyStatus: "HEALTHY",
      efficiencySummary: "Optimal complexity.",
      efficiencyObservations: ["Linear time complexity"],
      logicConcern: { detected: false },
      memoryConcern: { detected: false },
      recommendations: ["Keep up the good coding practices!"],
    }),
  });

  it("evaluates clean code as HEALTHY with transparent limitations", async () => {
    const subRepo = createMockRepo([cleanSubmission]);
    const diagRepo = createMockDiagnosisRepo();
    const provider = createMockProvider();
    const service = new CodeHealthService(subRepo, diagRepo, provider);

    const report = await service.generateReport(userA_Context, cleanSubmission.id);

    expect(report.submissionId).toBe(cleanSubmission.id);
    expect(report.overallStatus).toBe("HEALTHY");

    const syntaxDim = report.dimensions.find((d) => d.dimension === "syntax");
    const logicDim = report.dimensions.find((d) => d.dimension === "logic");
    const memoryDim = report.dimensions.find((d) => d.dimension === "memory");
    const readabilityDim = report.dimensions.find((d) => d.dimension === "readability");
    const efficiencyDim = report.dimensions.find((d) => d.dimension === "efficiency");

    expect(syntaxDim?.status).toBe("HEALTHY");
    expect(logicDim?.status).toBe("HEALTHY");
    expect(memoryDim?.status).toBe("HEALTHY");
    expect(readabilityDim?.status).toBe("HEALTHY");
    expect(efficiencyDim?.status).toBe("HEALTHY");

    // Check transparent limitation disclaimers
    expect(memoryDim?.limitations?.length).toBeGreaterThan(0);
    expect(memoryDim?.limitations?.[0]).toContain("does not prove the program is memory-safe");
  });

  it("deterministically overrides syntax dimension to ERROR when compiler error exists", async () => {
    const subRepo = createMockRepo([compilerErrorSubmission]);
    const diagRepo = createMockDiagnosisRepo();
    const provider = createMockProvider();
    const service = new CodeHealthService(subRepo, diagRepo, provider);

    const report = await service.generateReport(userA_Context, compilerErrorSubmission.id);

    // Observable compiler fact must override AI inference
    expect(report.overallStatus).toBe("ERROR");
    const syntaxDim = report.dimensions.find((d) => d.dimension === "syntax");
    expect(syntaxDim?.status).toBe("ERROR");
    expect(syntaxDim?.evidence.some((e) => e.source === "compiler")).toBe(true);
    expect(report.primaryIssue).toBeDefined();
  });

  it("deterministically sets logic to ERROR on runtime crash", async () => {
    const subRepo = createMockRepo([runtimeCrashSubmission]);
    const diagRepo = createMockDiagnosisRepo();
    const provider = createMockProvider();
    const service = new CodeHealthService(subRepo, diagRepo, provider);

    const report = await service.generateReport(userA_Context, runtimeCrashSubmission.id);

    expect(report.overallStatus).toBe("ERROR");
    const logicDim = report.dimensions.find((d) => d.dimension === "logic");
    expect(logicDim?.status).toBe("ERROR");
    expect(logicDim?.evidence.some((e) => e.source === "runtime")).toBe(true);
  });

  it("deterministically sets logic & efficiency dimension to ERROR on execution timeout", async () => {
    const subRepo = createMockRepo([timeoutSubmission]);
    const diagRepo = createMockDiagnosisRepo();
    const provider = createMockProvider();
    const service = new CodeHealthService(subRepo, diagRepo, provider);

    const report = await service.generateReport(userA_Context, timeoutSubmission.id);

    expect(report.overallStatus).toBe("ERROR");
    const logicDim = report.dimensions.find((d) => d.dimension === "logic");
    const efficiencyDim = report.dimensions.find((d) => d.dimension === "efficiency");
    expect(logicDim?.status).toBe("ERROR");
    expect(efficiencyDim?.status).toBe("ERROR");
    expect(logicDim?.evidence.some((e) => e.source === "execution")).toBe(true);
  });

  it("tags evidence provenance accurately across compiler, runtime, static, and AI sources", async () => {
    const subRepo = createMockRepo([compilerErrorSubmission]);
    const diagRepo = createMockDiagnosisRepo();
    const provider = createMockProvider();
    const service = new CodeHealthService(subRepo, diagRepo, provider);

    const report = await service.generateReport(userA_Context, compilerErrorSubmission.id);

    const syntaxDim = report.dimensions.find((d) => d.dimension === "syntax");
    const sources = syntaxDim?.evidence.map((e) => e.source);
    expect(sources).toContain("compiler");
  });

  it("rejects cross-tenant submission access attempt", async () => {
    const subRepo = createMockRepo([cleanSubmission]);
    const diagRepo = createMockDiagnosisRepo();
    const provider = createMockProvider();
    const service = new CodeHealthService(subRepo, diagRepo, provider);

    const attackerContext: AuthenticatedContext = {
      userId: "usr_attacker_999",
      email: "attacker@test.com",
      role: "student",
      provider: "email",
    };

    await expect(
      service.generateReport(attackerContext, cleanSubmission.id)
    ).rejects.toThrow(NotFoundError);

    expect(provider.generateHealthAnalysis).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated requests", async () => {
    const subRepo = createMockRepo([cleanSubmission]);
    const diagRepo = createMockDiagnosisRepo();
    const provider = createMockProvider();
    const service = new CodeHealthService(subRepo, diagRepo, provider);

    await expect(
      service.generateReport(null as unknown as AuthenticatedContext, cleanSubmission.id)
    ).rejects.toThrow("Authentication session is required");
  });

  it("prohibits arbitrary numerical score fields in generated health report", async () => {
    const subRepo = createMockRepo([cleanSubmission]);
    const diagRepo = createMockDiagnosisRepo();
    const provider = createMockProvider();
    const service = new CodeHealthService(subRepo, diagRepo, provider);

    const report = await service.generateReport(userA_Context, cleanSubmission.id);

    const reportRecord = report as unknown as Record<string, unknown>;
    expect(reportRecord.score).toBeUndefined();
    expect(reportRecord.percentage).toBeUndefined();
    expect(reportRecord.numericalGrade).toBeUndefined();
    expect(reportRecord.points).toBeUndefined();
  });
});
