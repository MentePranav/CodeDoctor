/**
 * Code Execution Service Boundary & Sandbox Contract
 *
 * CRITICAL SECURITY INVARIANT:
 * Arbitrary user-submitted code MUST NEVER be executed inside the Next.js / Node.js
 * web application process or directly on the host OS.
 *
 * All code execution is strictly offloaded to an isolated boundary.
 */

import type { ExecutionStatus, SupportedLanguage } from "@/types/submission";
import { EXECUTION_CONSTRAINTS } from "@/config/constants";
import {
  DockerSandboxExecutionBackend,
  UnavailableSandboxBackend,
  checkDockerAvailability,
} from "./docker-sandbox";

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
 */
export class PlaceholderExecutionBackend implements IExecutionBackend {
  async execute(request: ExecutionRequest): Promise<ExecutionResponse> {
    const rawStderr =
      `Code execution backend is not configured.\n` +
      `Language: ${request.language}\n` +
      `Arbitrary code execution is prohibited on the application server.\n` +
      `Hardened container execution will be activated when Docker is available.`;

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

import { isDemoMode } from "@/config/demo";
import { DemoExecutionBackend } from "./demo-backend";
import { RemoteExecutionBackend } from "./remote-backend";

export {
  DockerSandboxExecutionBackend,
  UnavailableSandboxBackend,
  checkDockerAvailability,
  DemoExecutionBackend,
  RemoteExecutionBackend,
};

/**
 * Default factory retrieving the appropriate execution backend.
 *
 * 1. In local Demo Mode (development only): returns DemoExecutionBackend with
 *    deterministic simulated results.
 * 2. In Cloud/Remote mode (when REMOTE_EXECUTION_SERVICE_URL is configured):
 *    returns RemoteExecutionBackend which communicates securely over HTTPS.
 * 3. In local Docker mode (when container runtime is available):
 *    returns DockerSandboxExecutionBackend.
 * 4. Otherwise: safely fails closed without host execution.
 */
export function getExecutionBackend(): IExecutionBackend {
  if (isDemoMode()) {
    return new DemoExecutionBackend();
  }

  const remoteUrl =
    process.env.REMOTE_EXECUTION_SERVICE_URL ||
    process.env.EXECUTION_RUNNER_URL;

  if (remoteUrl && !remoteUrl.includes("placeholder") && remoteUrl.startsWith("http")) {
    return new RemoteExecutionBackend();
  }

  return new DockerSandboxExecutionBackend();
}


