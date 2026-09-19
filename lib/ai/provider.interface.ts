import type { SupportedLanguage, ExecutionStatus } from "@/types/submission";
import type { Diagnosis } from "@/types/diagnosis";
import type { ProgressiveHintLevel, Hint } from "@/types/hint";
import type { TeachDetailLevel } from "@/types/teach";
import type {
  AIDiagnosisResponseInput,
  AIHintResponse,
  AISolutionRevealResponse,
  AITeachResponse,
} from "@/lib/validation";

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

/**
 * Sanitized input passed to the Progressive Hint provider.
 */
export interface HintInput {
  language: SupportedLanguage;
  sourceCode: string;
  diagnosis: Diagnosis;
  requestedLevel: ProgressiveHintLevel;
  previousHints?: Hint[];
}

/**
 * Sanitized input passed to the Solution Reveal provider.
 */
export interface SolutionRevealInput {
  language: SupportedLanguage;
  sourceCode: string;
  diagnosis: Diagnosis;
  previousHints?: Hint[];
}

/**
 * Pluggable provider interface for CodeDoctor Progressive Hints & Solution Reveal.
 */
export interface IHintProvider {
  generateHint(input: HintInput): Promise<AIHintResponse>;
  generateSolution(input: SolutionRevealInput): Promise<AISolutionRevealResponse>;
}

/**
 * Sanitized input passed to the Code Health AI analysis provider.
 */
export interface CodeHealthInput {
  language: SupportedLanguage;
  sourceCode: string;
  executionStatus: ExecutionStatus;
  stdout?: string | null;
  stderr?: string | null;
  exitCode?: number | null;
  diagnosis?: Diagnosis | null;
}

/**
 * Pluggable provider interface for CodeDoctor Code Health AI analysis.
 */
export interface ICodeHealthProvider {
  generateHealthAnalysis(input: CodeHealthInput): Promise<import("@/lib/validation/health.schema").AICodeHealthResponse>;
}

/**
 * Sanitized input passed to the Teach Me This AI provider.
 */
export interface TeachInput {
  language: SupportedLanguage;
  selectedCode: string;
  surroundingCode?: string;
  detailLevel?: TeachDetailLevel;
  diagnosis?: Diagnosis | null;
}

/**
 * Pluggable provider interface for CodeDoctor Teach Me This explanations.
 */
export interface ITeachProvider {
  explain(input: TeachInput): Promise<AITeachResponse>;
}


