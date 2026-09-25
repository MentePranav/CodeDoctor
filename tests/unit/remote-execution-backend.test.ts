import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { RemoteExecutionBackend } from "@/lib/execution/remote-backend";
import { getExecutionBackend } from "@/lib/execution/sandbox";
import type { ExecutionRequest } from "@/lib/execution/sandbox";
import {
  remoteExecutionRequestSchema,
  remoteExecutionResponseSchema,
} from "@/lib/validation/remote-execution.schema";

describe("RemoteExecutionBackend & Cloud Boundary Unit Tests", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
    delete process.env.CODEDOCTOR_DEMO_MODE;
    delete process.env.NEXT_PUBLIC_CODEDOCTOR_DEMO_MODE;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe("Configuration & Availability Checks", () => {
    it("reports not configured when service URL is empty or missing", () => {
      const backend = new RemoteExecutionBackend({ serviceUrl: "" });
      expect(backend.isConfigured()).toBe(false);
    });

    it("reports not configured when service URL contains placeholder", () => {
      const backend = new RemoteExecutionBackend({
        serviceUrl: "https://your-runner-placeholder.co",
      });
      expect(backend.isConfigured()).toBe(false);
    });

    it("reports configured when valid HTTPS URL is provided", () => {
      const backend = new RemoteExecutionBackend({
        serviceUrl: "https://executor.codedoctor.internal",
      });
      expect(backend.isConfigured()).toBe(true);
    });
  });

  describe("Fail-Closed Behavior When Unconfigured", () => {
    it("fails closed safely without host execution when unconfigured", async () => {
      const backend = new RemoteExecutionBackend({ serviceUrl: "" });
      const request: ExecutionRequest = {
        language: "c",
        sourceCode: '#include <stdio.h>\nint main() { printf("hi"); return 0; }',
      };

      const result = await backend.execute(request);
      expect(result.status).toBe("system_error");
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain("Execution service unavailable");
      expect(result.stdout).toBe("");
    });
  });

  describe("Request Dispatch & Authentication Headers", () => {
    it("attaches Authorization Bearer token and X-Execution-Id headers", async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          status: "completed",
          stdout: "Hello, Remote!\n",
          stderr: "",
          exitCode: 0,
          executionDurationMs: 42,
          memoryUsageKb: 1024,
        }),
      });
      globalThis.fetch = mockFetch;

      const backend = new RemoteExecutionBackend({
        serviceUrl: "https://executor.codedoctor.internal",
        serviceSecret: "super-secret-service-token-12345",
      });

      const request: ExecutionRequest = {
        language: "c",
        sourceCode: '#include <stdio.h>\nint main() { printf("Hello, Remote!\\n"); return 0; }',
        stdin: "custom input",
      };

      const result = await backend.execute(request);

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [url, options] = mockFetch.mock.calls[0];
      expect(url).toBe("https://executor.codedoctor.internal/api/v1/execute");
      expect(options.method).toBe("POST");
      expect(options.headers["Authorization"]).toBe("Bearer super-secret-service-token-12345");
      expect(options.headers["Content-Type"]).toBe("application/json");
      expect(options.headers["X-Execution-Id"]).toMatch(/^exec_\d+_/);

      const sentBody = JSON.parse(options.body);
      expect(sentBody.language).toBe("c");
      expect(sentBody.sourceCode).toContain("Hello, Remote!");
      expect(sentBody.stdin).toBe("custom input");
      expect(sentBody.limits.timeoutMs).toBe(5000);
      expect(sentBody.limits.memoryLimitMb).toBe(64);

      expect(result.status).toBe("completed");
      expect(result.stdout).toBe("Hello, Remote!\n");
      expect(result.exitCode).toBe(0);
      expect(result.durationMs).toBe(42);
    });
  });

  describe("Remote Failure & Network Error Handling", () => {
    it("fails closed on HTTP 500/502/503 errors from remote runner", async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        json: async () => ({ error: "Worker pool capacity exhausted" }),
      });

      const backend = new RemoteExecutionBackend({
        serviceUrl: "https://executor.codedoctor.internal",
      });

      const result = await backend.execute({
        language: "c",
        sourceCode: '#include <stdio.h>\nint main() { return 0; }',
      });

      expect(result.status).toBe("system_error");
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain("Execution service unavailable");
    });

    it("fails closed when remote runner returns invalid or corrupted schema", async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          status: "UNKNOWN_MALICIOUS_STATUS",
          maliciousField: true,
        }),
      });

      const backend = new RemoteExecutionBackend({
        serviceUrl: "https://executor.codedoctor.internal",
      });

      const result = await backend.execute({
        language: "c",
        sourceCode: '#include <stdio.h>\nint main() { return 0; }',
      });

      expect(result.status).toBe("system_error");
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain("Execution service returned invalid response format");
    });

    it("fails closed on network timeout or connection reset", async () => {
      globalThis.fetch = vi.fn().mockRejectedValue(new Error("fetch failed: ECONNREFUSED"));

      const backend = new RemoteExecutionBackend({
        serviceUrl: "https://executor.codedoctor.internal",
      });

      const result = await backend.execute({
        language: "c",
        sourceCode: '#include <stdio.h>\nint main() { return 0; }',
      });

      expect(result.status).toBe("system_error");
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain("Execution service unavailable");
    });
  });

  describe("Output Truncation Invariants", () => {
    it("truncates excessively long outputs to safe limits", async () => {
      const hugeOutput = "A".repeat(20000);
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          status: "completed",
          stdout: hugeOutput,
          stderr: "",
          exitCode: 0,
          executionDurationMs: 100,
          memoryUsageKb: 1024,
        }),
      });

      const backend = new RemoteExecutionBackend({
        serviceUrl: "https://executor.codedoctor.internal",
      });

      const result = await backend.execute({
        language: "c",
        sourceCode: '#include <stdio.h>\nint main() { return 0; }',
      });

      expect(result.stdout.length).toBeLessThanOrEqual(10050);
      expect(result.stdout).toContain("...[stdout truncated]");
    });
  });

  describe("Backend Factory Selection", () => {
    it("selects DemoExecutionBackend when CODEDOCTOR_DEMO_MODE=true", () => {
      process.env.CODEDOCTOR_DEMO_MODE = "true";
      process.env.REMOTE_EXECUTION_SERVICE_URL = "https://executor.codedoctor.internal";

      const backend = getExecutionBackend();
      expect(backend.constructor.name).toBe("DemoExecutionBackend");
    });

    it("selects RemoteExecutionBackend when REMOTE_EXECUTION_SERVICE_URL is set in standard mode", () => {
      delete process.env.CODEDOCTOR_DEMO_MODE;
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      process.env.REMOTE_EXECUTION_SERVICE_URL = "https://executor.codedoctor.internal";


      const backend = getExecutionBackend();
      expect(backend.constructor.name).toBe("RemoteExecutionBackend");
    });
  });

  describe("Schema Contract Definitions", () => {
    it("validates valid RemoteExecutionRequest payloads", () => {
      const validReq = {
        executionId: "exec_12345",
        language: "c",
        sourceCode: '#include <stdio.h>\nint main() { return 0; }',
        stdin: "",
        limits: {
          timeoutMs: 5000,
          memoryLimitMb: 64,
          maxOutputBytes: 10000,
        },
      };
      const parsed = remoteExecutionRequestSchema.parse(validReq);
      expect(parsed.executionId).toBe("exec_12345");
      expect(parsed.language).toBe("c");
    });

    it("validates valid RemoteExecutionResponse payloads", () => {
      const validRes = {
        status: "completed",
        stdout: "Output text",
        stderr: "",
        exitCode: 0,
        executionDurationMs: 55,
        memoryUsageKb: 2048,
        timedOut: false,
      };
      const parsed = remoteExecutionResponseSchema.parse(validRes);
      expect(parsed.status).toBe("completed");
      expect(parsed.exitCode).toBe(0);
    });
  });
});
