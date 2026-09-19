/**
 * Code Execution Service Boundary & Sandbox Contract
 *
 * CRITICAL SECURITY INVARIANT:
 * Arbitrary user-submitted code MUST NEVER be executed inside the Next.js / Node.js
 * web application process.
 *
 * All code execution is offloaded to an isolated boundary. In Phase 4, a safe
 * deterministic PlaceholderExecutionBackend is used to verify the request/response
 * pipeline without executing untrusted code on the host application server.
 *
 * Future Sandbox Requirements:
 * - Read-only root filesystem
 * - Non-root execution user
 * - No network egress
 * - Hard CPU time limits (cgroups)
 * - Memory caps (e.g. 256MB)
 * - PIDs / process limit (fork-bomb prevention)
 * - Ephemeral disposable workspace
 */

import type { ExecutionStatus, SupportedLanguage } from "@/types/submission";
import { EXECUTION_CONSTRAINTS } from "@/config/constants";

export interface ExecutionRequest {
  language: SupportedLanguage;
  sourceCode: string;
  stdin?: string;
  timeoutMs?: number;
  memoryLimitMb?: number;
}

export interface ExecutionResponse {
  status: ExecutionStatus;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number | null;
  memoryKb: number | null;
}

/**
 * Pluggable backend interface for code execution.
 */
export interface IExecutionBackend {
  execute(request: ExecutionRequest): Promise<ExecutionResponse>;
}

export interface IExecutionService {
  execute(request: ExecutionRequest): Promise<ExecutionResponse>;
}

/**
 * Phase 4 Safe Placeholder Backend
 *
 * Explicitly and honestly reports that code execution backend is not configured in Phase 4.
 * Guarantees that:
 * 1. NO user code is passed to eval, new Function, child_process, or system shells.
 * 2. NO fake program output is returned.
 * 3. Output size limits are strictly respected.
 */
export class PlaceholderExecutionBackend implements IExecutionBackend {
  async execute(request: ExecutionRequest): Promise<ExecutionResponse> {
    const rawStderr =
      `Code execution backend is not configured in Phase 4.\n` +
      `Language: ${request.language}\n` +
      `Arbitrary code execution is prohibited on the application server.\n` +
      `Hardened container execution will be activated in the dedicated sandbox phase.`;

    // Enforce output truncation limit
    const truncatedStderr =
      rawStderr.length > EXECUTION_CONSTRAINTS.MAX_OUTPUT_LENGTH
        ? rawStderr.slice(0, EXECUTION_CONSTRAINTS.MAX_OUTPUT_LENGTH) + "\n...[output truncated]"
        : rawStderr;

    return {
      status: "system_error",
      stdout: "",
      stderr: truncatedStderr,
      exitCode: 1,
      durationMs: 0,
      memoryKb: 0,
    };
  }
}
