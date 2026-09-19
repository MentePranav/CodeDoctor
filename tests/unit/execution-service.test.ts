import { describe, it, expect, vi } from "vitest";
import { ExecutionService } from "@/server/services/execution.service";
import type { ISubmissionRepository } from "@/server/repositories/submission.repository";
import type { IExecutionBackend, ExecutionResponse } from "@/lib/execution/sandbox";
import type { AuthenticatedContext } from "@/types/auth";
import type { Submission } from "@/types/submission";
import { AppError } from "@/server/errors";
import { EXECUTION_CONSTRAINTS } from "@/config/constants";

describe("ExecutionService Unit Tests", () => {
  const mockAuthContext: AuthenticatedContext = {
    userId: "usr_auth_123",
    email: "student@codedoctor.test",
    role: "student",
    provider: "email",
  };

  const createMockRepo = (): ISubmissionRepository => {
    const submissions = new Map<string, Submission>();

    return {
      create: vi.fn().mockImplementation(async (data) => {
        const id = `sub_${Date.now()}`;
        const row: Submission = {
          id,
          userId: data.userId,
          language: data.language,
          sourceCode: data.sourceCode,
          input: data.input || "",
          executionStatus: data.executionStatus,
          stdout: data.stdout || null,
          stderr: data.stderr || null,
          exitCode: data.exitCode || null,
          executionDurationMs: data.executionDurationMs || null,
          memoryUsageKb: data.memoryUsageKb || null,
          createdAt: new Date(),
        };
        submissions.set(id, row);
        return row;
      }),
      findById: vi.fn().mockImplementation(async (id, userId) => {
        const row = submissions.get(id);
        return row && row.userId === userId ? row : null;
      }),
      findByUserId: vi.fn().mockImplementation(async (userId) => {
        return Array.from(submissions.values()).filter((s) => s.userId === userId);
      }),
      updateExecutionResult: vi.fn().mockImplementation(async (id, userId, updates) => {
        const row = submissions.get(id);
        if (!row || row.userId !== userId) {
          throw new Error("Not found");
        }
        const updated: Submission = {
          ...row,
          executionStatus: updates.executionStatus,
          stdout: updates.stdout !== undefined ? updates.stdout : row.stdout,
          stderr: updates.stderr !== undefined ? updates.stderr : row.stderr,
          exitCode: updates.exitCode !== undefined ? updates.exitCode : row.exitCode,
          executionDurationMs:
            updates.executionDurationMs !== undefined
              ? updates.executionDurationMs
              : row.executionDurationMs,
          memoryUsageKb:
            updates.memoryUsageKb !== undefined ? updates.memoryUsageKb : row.memoryUsageKb,
        };
        submissions.set(id, updated);
        return updated;
      }),
    };
  };

  it("successfully orchestrates C execution with safe placeholder backend", async () => {
    const mockRepo = createMockRepo();
    const mockBackend: IExecutionBackend = {
      execute: vi.fn().mockResolvedValue({
        status: "system_error",
        stdout: "",
        stderr: "Code execution backend is not configured in Phase 4.",
        exitCode: 1,
        durationMs: 0,
        memoryKb: 0,
      } satisfies ExecutionResponse),
    };

    const service = new ExecutionService(mockRepo, mockBackend);

    const result = await service.runCode(mockAuthContext, {
      language: "c",
      sourceCode: '#include <stdio.h>\nint main() { printf("Hello"); return 0; }',
      input: "test input",
    });

    expect(result.userId).toBe("usr_auth_123");
    expect(result.language).toBe("c");
    expect(result.status).toBe("system_error");
    expect(result.stderr).toContain("Code execution backend is not configured in Phase 4.");

    expect(mockRepo.create).toHaveBeenCalledTimes(1);
    expect(mockBackend.execute).toHaveBeenCalledTimes(1);
    expect(mockRepo.updateExecutionResult).toHaveBeenCalledTimes(1);
  });

  it("rejects execution for unsupported/planned languages (e.g. python in Phase 4)", async () => {
    const mockRepo = createMockRepo();
    const service = new ExecutionService(mockRepo);

    await expect(
      service.runCode(mockAuthContext, {
        language: "python",
        sourceCode: 'print("hello")',
      })
    ).rejects.toThrow(AppError);
  });

  it("rejects unauthenticated requests at policy boundary", async () => {
    const mockRepo = createMockRepo();
    const service = new ExecutionService(mockRepo);

    await expect(
      service.runCode(null as unknown as AuthenticatedContext, {
        language: "c",
        sourceCode: "int main() { return 0; }",
      })
    ).rejects.toThrow("Authentication session is required");
  });

  it("ignores client-spoofed user_id in payload and binds authenticated user ID", async () => {
    const mockRepo = createMockRepo();
    const mockBackend: IExecutionBackend = {
      execute: vi.fn().mockResolvedValue({
        status: "completed",
        stdout: "OK",
        stderr: "",
        exitCode: 0,
        durationMs: 10,
        memoryKb: 512,
      }),
    };

    const service = new ExecutionService(mockRepo, mockBackend);

    const result = await service.runCode(mockAuthContext, {
      language: "c",
      sourceCode: "int main() { return 0; }",
      // Attacker attempts to pass forged userId in extra object properties
      ...({ userId: "VICTIM_USER_999" } as Record<string, unknown>),
    });

    expect(result.userId).toBe("usr_auth_123");
    expect(result.userId).not.toBe("VICTIM_USER_999");
  });

  it("truncates oversized execution output exceeding MAX_OUTPUT_LENGTH", async () => {
    const mockRepo = createMockRepo();
    const oversizedStderr = "E".repeat(EXECUTION_CONSTRAINTS.MAX_OUTPUT_LENGTH + 500);

    const mockBackend: IExecutionBackend = {
      execute: vi.fn().mockResolvedValue({
        status: "runtime_error",
        stdout: "",
        stderr: oversizedStderr,
        exitCode: 1,
        durationMs: 50,
        memoryKb: 1024,
      }),
    };

    const service = new ExecutionService(mockRepo, mockBackend);

    const result = await service.runCode(mockAuthContext, {
      language: "c",
      sourceCode: "int main() { return 1; }",
    });

    expect(result.stderr.length).toBeLessThanOrEqual(
      EXECUTION_CONSTRAINTS.MAX_OUTPUT_LENGTH + 50
    );
    expect(result.stderr).toContain("...[stderr truncated]");
  });
});
