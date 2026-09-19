import type { SupportedLanguage, ExecutionStatus } from "@/types/submission";
import type { AIDiagnosisResponseInput } from "@/lib/validation";

/**
 * Sanitized diagnostic input passed to the AI provider boundary.
 *
 * CRITICAL PRIVACY & SECURITY RULE:
 * This input MUST contain ONLY the student's code and execution telemetry.
 * NEVER include passwords, auth tokens, database credentials, user emails, or internal IDs.
 */
export interface DiagnosticianInput {
  language: SupportedLanguage;
  sourceCode: string;
  stdin?: string;
  executionStatus: ExecutionStatus;
  stdout?: string | null;
  stderr?: string | null;
  exitCode?: number | null;
  executionDurationMs?: number | null;
}

/**
 * Pluggable provider interface for CodeDoctor AI Diagnostician.
 */
export interface IDiagnosticianProvider {
  diagnose(input: DiagnosticianInput): Promise<AIDiagnosisResponseInput>;
}
