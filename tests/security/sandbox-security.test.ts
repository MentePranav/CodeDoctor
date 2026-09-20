import { describe, it, expect, vi, beforeEach } from "vitest";
import { ExecutionService } from "@/server/services/execution.service";
import type { ISubmissionRepository } from "@/server/repositories";
import type { Submission } from "@/types/submission";
import type { AuthenticatedContext } from "@/types/auth";
import { AppError, UnauthorizedError } from "@/server/errors";
import {
  UnavailableSandboxBackend,
  buildDockerRunArgs,
} from "@/lib/execution/docker-sandbox";
import { globalConcurrencyGuard } from "@/lib/execution/concurrency-guard";

class MockSubmissionRepo implements ISubmissionRepository {
  public submissions: Submission[] = [];

  async findById(id: string, userId: string): Promise<Submission | null> {
    return this.submissions.find((s) => s.id === id && s.userId === userId) || null;
  }
  async findByUserId(userId: string): Promise<Submission[]> {
    return this.submissions.filter((s) => s.userId === userId);
  }
  async create(submission: Omit<Submission, "id" | "createdAt">): Promise<Submission> {
    const created: Submission = {
      ...submission,
      id: `sub_${this.submissions.length + 1}`,
      createdAt: new Date(),
    };
    this.submissions.push(created);
    return created;
  }
  async updateExecutionResult(
    id: string,
    userId: string,
    result: {
      executionStatus: Submission["executionStatus"];
      stdout: string | null;
      stderr: string | null;
      exitCode: number | null;
      executionDurationMs: number | null;
      memoryUsageKb: number | null;
    }
  ): Promise<Submission> {
    const sub = this.submissions.find((s) => s.id === id && s.userId === userId);
    if (!sub) throw new Error("Not found");
    sub.executionStatus = result.executionStatus;
    sub.stdout = result.stdout;
    sub.stderr = result.stderr;
    sub.exitCode = result.exitCode;
    sub.executionDurationMs = result.executionDurationMs;
    sub.memoryUsageKb = result.memoryUsageKb;
    return sub;
  }
}

describe("Security: Execution Sandbox Boundaries & Threat Defenses", () => {
  const userAlice: AuthenticatedContext = {
    userId: "usr_alice_sandbox",
    role: "student",
    provider: "google",
  };

  beforeEach(() => {
    globalConcurrencyGuard.reset();
    vi.restoreAllMocks();
  });

  it("rejects unauthenticated execution requests", async () => {
    const repo = new MockSubmissionRepo();
    const service = new ExecutionService(repo, new UnavailableSandboxBackend());

    const unauth = {} as unknown as AuthenticatedContext;

    await expect(
      service.runCode(unauth, {
        language: "c",
        sourceCode: "int main() { return 0; }",
      })
    ).rejects.toThrow(UnauthorizedError);
  });

  it("rejects unsupported languages at the execution service boundary", async () => {
    const repo = new MockSubmissionRepo();
    const service = new ExecutionService(repo, new UnavailableSandboxBackend());

    // C++ is currently planned, not yet active in Phase 12
    await expect(
      service.runCode(userAlice, {
        language: "cpp",
        sourceCode: "#include <iostream>\nint main() { return 0; }",
      })
    ).rejects.toThrow(AppError);
  });

  it("safely rejects execution when sandbox runtime is unavailable without host execution", async () => {
    const repo = new MockSubmissionRepo();
    const unavailableBackend = new UnavailableSandboxBackend("Docker daemon not detected on host");
    const service = new ExecutionService(repo, unavailableBackend);

    const result = await service.runCode(userAlice, {
      language: "c",
      sourceCode: "int main() { return 0; }",
    });

    expect(result.status).toBe("system_error");
    expect(result.stderr).toContain("Code execution is currently unavailable");
    expect(result.stderr).toContain("Docker daemon not detected on host");
    expect(result.stderr).toContain("Untrusted code execution is prohibited directly on the host");
  });

  it("verifies container security arguments strictly enforce non-root, read-only root, no network, and resource caps", () => {
    const args = buildDockerRunArgs({
      containerName: "sandbox_sec_test",
      memoryMb: 256,
    });

    // 1. Unprivileged user
    const userIndex = args.indexOf("--user");
    expect(userIndex).toBeGreaterThanOrEqual(0);
    expect(args[userIndex + 1]).toBe("10001:10001");

    // 2. Read-only root filesystem
    expect(args).toContain("--read-only");

    // 3. Network disabled
    const netIndex = args.indexOf("--network");
    expect(netIndex).toBeGreaterThanOrEqual(0);
    expect(args[netIndex + 1]).toBe("none");

    // 4. Dropped capabilities
    const capIndex = args.indexOf("--cap-drop");
    expect(capIndex).toBeGreaterThanOrEqual(0);
    expect(args[capIndex + 1]).toBe("ALL");

    // 5. No new privileges
    const secIndex = args.indexOf("--security-opt");
    expect(secIndex).toBeGreaterThanOrEqual(0);
    expect(args[secIndex + 1]).toBe("no-new-privileges");

    // 6. Memory and PID limits
    expect(args).toContain("--memory");
    expect(args).toContain("--pids-limit");
  });

  it("enforces concurrency guard throttling to prevent resource exhaustion attacks", async () => {
    const repo = new MockSubmissionRepo();
    // Simulate long-running backend that holds slots
    const holdResolvers: Array<() => void> = [];
    const holdBackend = {
      execute: () =>
        new Promise<{
          status: "completed";
          stdout: string;
          stderr: string;
          exitCode: number;
          durationMs: number;
          memoryKb: number;
        }>((resolve) => {
          holdResolvers.push(() =>
            resolve({
              status: "completed",
              stdout: "ok",
              stderr: "",
              exitCode: 0,
              durationMs: 10,
              memoryKb: 100,
            })
          );
        }),
    };

    const service = new ExecutionService(repo, holdBackend);

    // Launch first execution for Alice
    const run1 = service.runCode(userAlice, {
      language: "c",
      sourceCode: "int main() { return 0; }",
    });

    // Launch second execution for Alice (allowed, max 2)
    const run2 = service.runCode(userAlice, {
      language: "c",
      sourceCode: "int main() { return 0; }",
    });

    // Launch third execution for Alice (should be throttled with USER_CONCURRENCY_LIMIT)
    await expect(
      service.runCode(userAlice, {
        language: "c",
        sourceCode: "int main() { return 0; }",
      })
    ).rejects.toThrowError(/concurrent/i);

    // Release all held slots
    holdResolvers.forEach((r) => r());
    await Promise.all([run1, run2]);
  });
});
