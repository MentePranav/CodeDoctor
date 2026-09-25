/**
 * CodeDoctor Remote Execution Backend
 *
 * Implements secure server-to-server dispatch of untrusted code execution
 * to an isolated, dedicated remote execution service (Linux + Docker / gVisor).
 *
 * SECURITY INVARIANTS:
 * 1. Untrusted user code NEVER executes inside the Next.js application host process or on the developer's laptop.
 * 2. Service-to-service communication uses authenticated headers with server-only secrets.
 * 3. All incoming responses from the remote service undergo strict runtime schema validation via Zod.
 * 4. If the remote service is unreachable, times out, or fails validation, it MUST FAIL CLOSED.
 * 5. Under NO circumstance will this backend fall back to local shell/host process execution.
 */

import type {
  ExecutionRequest,
  ExecutionResponse,
  IExecutionBackend,
} from "./sandbox";
import {
  remoteExecutionRequestSchema,
  remoteExecutionResponseSchema,
  type RemoteExecutionRequest,
} from "@/lib/validation/remote-execution.schema";
import { EXECUTION_CONSTRAINTS } from "@/config/constants";

export interface RemoteExecutionBackendOptions {
  serviceUrl?: string;
  serviceSecret?: string;
  networkTimeoutMs?: number;
}

export class RemoteExecutionBackend implements IExecutionBackend {
  private readonly serviceUrl: string;
  private readonly serviceSecret: string;
  private readonly networkTimeoutMs: number;

  constructor(options: RemoteExecutionBackendOptions = {}) {
    this.serviceUrl = (
      options.serviceUrl ||
      process.env.REMOTE_EXECUTION_SERVICE_URL ||
      process.env.EXECUTION_RUNNER_URL ||
      ""
    ).trim();

    this.serviceSecret = (
      options.serviceSecret ||
      process.env.REMOTE_EXECUTION_SERVICE_SECRET ||
      process.env.EXECUTION_RUNNER_AUTH_TOKEN ||
      ""
    ).trim();

    this.networkTimeoutMs = options.networkTimeoutMs || 10000;
  }

  isConfigured(): boolean {
    return (
      Boolean(this.serviceUrl) &&
      !this.serviceUrl.includes("placeholder") &&
      this.serviceUrl.startsWith("http")
    );
  }

  async execute(request: ExecutionRequest): Promise<ExecutionResponse> {
    // 1. Fail closed immediately if remote service URL is not configured
    if (!this.isConfigured()) {
      return {
        status: "system_error",
        stdout: "",
        stderr:
          "Execution service unavailable. Your code was not executed. Please try again later.",
        exitCode: 1,
        durationMs: null,
        memoryKb: null,
      };
    }

    // 2. Build structured, validated request payload
    const executionId = `exec_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const rawPayload: RemoteExecutionRequest = {
      executionId,
      language: request.language,
      sourceCode: request.sourceCode,
      stdin: request.stdin || "",
      limits: {
        timeoutMs: request.timeoutMs || EXECUTION_CONSTRAINTS.DEFAULT_TIMEOUT_MS,
        memoryLimitMb: request.memoryLimitMb || 64,
        maxOutputBytes: EXECUTION_CONSTRAINTS.MAX_OUTPUT_LENGTH,
      },
    };

    let validatedPayload: RemoteExecutionRequest;
    try {
      validatedPayload = remoteExecutionRequestSchema.parse(rawPayload);
    } catch {
      return {
        status: "system_error",
        stdout: "",
        stderr: "Invalid execution request parameters.",
        exitCode: 1,
        durationMs: null,
        memoryKb: null,
      };
    }

    // 3. Prepare endpoint URL
    const baseUrl = this.serviceUrl.replace(/\/+$/, "");
    const endpoint = baseUrl.endsWith("/api/v1/execute")
      ? baseUrl
      : `${baseUrl}/api/v1/execute`;

    // 4. Dispatch authenticated HTTP POST request to remote service
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.networkTimeoutMs);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-Execution-Id": executionId,
      };

      if (this.serviceSecret) {
        headers["Authorization"] = `Bearer ${this.serviceSecret}`;
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(validatedPayload),
        signal: controller.signal,
      });

      if (!response.ok) {
        return {
          status: "system_error",
          stdout: "",
          stderr:
            "Execution service unavailable. Your code was not executed. Please try again later.",
          exitCode: 1,
          durationMs: null,
          memoryKb: null,
        };
      }

      const rawJson = await response.json();

      // 5. Strictly validate response schema against untrusted external service boundary
      const parseResult = remoteExecutionResponseSchema.safeParse(rawJson);
      if (!parseResult.success) {
        return {
          status: "system_error",
          stdout: "",
          stderr:
            "Execution service returned invalid response format. Your code was not executed.",
          exitCode: 1,
          durationMs: null,
          memoryKb: null,
        };
      }

      const validatedResponse = parseResult.data;

      // 6. Enforce safe output truncation
      const maxLen = EXECUTION_CONSTRAINTS.MAX_OUTPUT_LENGTH;
      const stdout =
        validatedResponse.stdout.length > maxLen
          ? validatedResponse.stdout.slice(0, maxLen) + "\n...[stdout truncated]"
          : validatedResponse.stdout;

      const stderr =
        validatedResponse.stderr.length > maxLen
          ? validatedResponse.stderr.slice(0, maxLen) + "\n...[stderr truncated]"
          : validatedResponse.stderr;

      return {
        status: validatedResponse.status,
        stdout,
        stderr,
        exitCode: validatedResponse.exitCode,
        durationMs: validatedResponse.executionDurationMs,
        memoryKb: validatedResponse.memoryUsageKb,
      };
    } catch {
      // 7. Fail closed on network failure, abort timeout, or unreachable service
      return {
        status: "system_error",
        stdout: "",
        stderr:
          "Execution service unavailable. Your code was not executed. Please try again later.",
        exitCode: 1,
        durationMs: null,
        memoryKb: null,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
