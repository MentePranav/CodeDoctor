/**
 * CodeDoctor AI Diagnostic Boundary Interface
 *
 * UNTRUSTED BOUNDARY:
 * All responses received from this interface must undergo strict runtime schema validation
 * via Zod before being used or persisted.
 */

import type { AIDiagnosisResponseInput } from "@/lib/validation";

export interface AIDiagnosticRequest {
  code: string;
  language: string;
  stdout: string | null;
  stderr: string | null;
  exitCode: number | null;
  studentLevel?: "beginner" | "intermediate" | "advanced";
}

export interface IAIServiceClient {
  generateDiagnosis(request: AIDiagnosticRequest): Promise<AIDiagnosisResponseInput>;
  generateNextHint(diagnosisId: string, currentLevel: number): Promise<string>;
}
