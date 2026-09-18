/**
 * Code Execution Service Boundary & Sandbox Contract
 *
 * CRITICAL SECURITY INVARIANT:
 * Arbitrary user-submitted code MUST NEVER be executed inside the Next.js / Node.js
 * web application process.
 *
 * All code execution is offloaded to an isolated microservice running containers with:
 * - Read-only root filesystem
 * - Non-root execution user
 * - No network egress
 * - Hard CPU time limits (cgroups)
 * - Memory caps (e.g. 256MB)
 * - PIDs / process limit (fork-bomb prevention)
 */

import type { ExecutionStatus, SupportedLanguage } from "@/types/submission";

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
  exitCode: number;
  durationMs: number;
  memoryKb: number;
}

export interface IExecutionService {
  execute(request: ExecutionRequest): Promise<ExecutionResponse>;
}
