/**
 * CodeDoctor Diagnosis Domain Model
 *
 * Generated when the "CodeDoctor toggle" is enabled for an analyzed submission.
 * Designed to pinpoint the pedagogical root cause rather than merely giving away code fixes.
 */

export type BugCategory =
  | "syntax_error"
  | "type_error"
  | "off_by_one"
  | "infinite_loop"
  | "null_or_undefined_dereference"
  | "logic_flaw"
  | "concurrency_issue"
  | "memory_leak"
  | "boundary_condition_failure"
  | "algorithmic_inefficiency"
  | "unhandled_exception"
  | "misunderstood_api";

export type DiagnosisSeverity = "critical" | "warning" | "pedagogical_nudge" | "optimization";

export interface CodeHealthReport {
  readabilityScore: number; // 0 - 100
  maintainabilityScore: number; // 0 - 100
  detectedAntiPatterns: string[];
  strengths: string[];
  improvementAreas: string[];
}

export interface Diagnosis {
  /** Unique primary identifier for this diagnosis */
  id: string;
  /** Linked submission ID */
  submissionId: string;
  /** Owner of the diagnosed code (must match submission userId) */
  userId: string;
  /** Categorization of the bug */
  bugCategory: BugCategory;
  /** Severity level */
  severity: DiagnosisSeverity;
  /** Core root cause description */
  rootCause: string;
  /** Foundational computer science or language concept (e.g., 'recursion-base-case', 'array-indexing') */
  underlyingConcept: string;
  /** Pedagogical explanation guiding the student without giving away the direct answer */
  explanation: string;
  /** Model confidence score between 0.0 and 1.0 */
  confidence: number;
  /** Optional code health report evaluation */
  healthReport?: CodeHealthReport;
  /** Creation timestamp */
  createdAt: Date;
}
