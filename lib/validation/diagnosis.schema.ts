import { z } from "zod";

export const bugCategoryEnum = z.enum([
  "syntax_error",
  "type_error",
  "off_by_one",
  "infinite_loop",
  "null_or_undefined_dereference",
  "logic_flaw",
  "concurrency_issue",
  "memory_leak",
  "boundary_condition_failure",
  "algorithmic_inefficiency",
  "unhandled_exception",
  "misunderstood_api",
]);

export const diagnosisSeverityEnum = z.enum([
  "critical",
  "warning",
  "pedagogical_nudge",
  "optimization",
]);

export const evidenceTypeEnum = z.enum([
  "compiler_error",
  "runtime_error",
  "source_pattern",
  "execution_output",
  "user_input",
]);

export const codeHealthReportSchema = z.object({
  readabilityScore: z.number().min(0).max(100),
  maintainabilityScore: z.number().min(0).max(100),
  detectedAntiPatterns: z.array(z.string()),
  strengths: z.array(z.string()),
  improvementAreas: z.array(z.string()),
});

export const misconceptionSchema = z.object({
  detected: z.boolean(),
  concept: z.string().min(1).max(100),
  confidence: z.number().min(0).max(1),
  explanation: z.string().max(1000).optional(),
  relatedConcepts: z.array(z.string().max(50)).optional(),
});

export const evidenceSchema = z.object({
  type: evidenceTypeEnum,
  message: z.string().min(1).max(1000),
  location: z
    .object({
      line: z.number().int().positive().optional(),
      column: z.number().int().positive().optional(),
    })
    .optional(),
});

/**
 * Untrusted AI Output Validation Schema
 * CRITICAL: AI outputs MUST be strictly validated against this schema before persistence or use.
 */
export const aiDiagnosisResponseSchema = z.object({
  bugCategory: bugCategoryEnum,
  severity: diagnosisSeverityEnum,
  rootCause: z.string().min(1).max(500),
  underlyingConcept: z.string().min(1).max(100),
  explanation: z.string().min(1).max(2000),
  confidence: z.number().min(0).max(1),
  misconception: misconceptionSchema.optional(),
  evidence: z.array(evidenceSchema).optional(),
  healthReport: codeHealthReportSchema.optional(),
});

export type AIDiagnosisResponseInput = z.infer<typeof aiDiagnosisResponseSchema>;
export type AIDiagnosisResponse = AIDiagnosisResponseInput;

/**
 * Client API Request Validation Schema for POST /api/diagnosis
 */
export const diagnoseRequestSchema = z.object({
  submissionId: z.string().uuid("Invalid submission ID format (must be a valid UUID)"),
});

export type DiagnoseRequestInput = z.infer<typeof diagnoseRequestSchema>;
