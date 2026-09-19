/**
 * CodeDoctor Code Health Domain Model
 *
 * Provides a structured, evidence-based evaluation of student code across
 * 5 explicit dimensions (Syntax, Logic, Memory Safety, Readability, Efficiency).
 *
 * CRITICAL PHILOSOPHY:
 * Avoids arbitrary, unexplainable numerical scores (e.g. 72/100).
 * Instead, maps observable compiler/execution facts and quarantined AI inferences
 * into transparent categorical states with grounded evidence and limitations.
 */

export type HealthStatus = "HEALTHY" | "WARNING" | "ERROR" | "UNKNOWN";

export type HealthDimensionType =
  | "syntax"
  | "logic"
  | "memory"
  | "readability"
  | "efficiency";

export type EvidenceSource =
  | "compiler"
  | "runtime"
  | "static_analysis"
  | "ai_inference"
  | "execution";

export type EvidenceSeverity = "info" | "warning" | "error";

export interface HealthEvidence {
  source: EvidenceSource;
  message: string;
  severity: EvidenceSeverity;
  location?: {
    line?: number;
    column?: number;
  };
}

export interface HealthDimension {
  dimension: HealthDimensionType;
  status: HealthStatus;
  summary: string;
  evidence: HealthEvidence[];
  confidence?: number;
  limitations?: string[];
}

export interface PrimaryIssue {
  title: string;
  explanation: string;
  severity: "info" | "warning" | "error";
  underlyingConcept?: string;
}

export interface CodeHealthReport {
  id: string;
  submissionId: string;
  userId: string;
  overallStatus: HealthStatus;
  dimensions: HealthDimension[];
  primaryIssue?: PrimaryIssue;
  recommendations: string[];
  generatedAt: Date;
}
