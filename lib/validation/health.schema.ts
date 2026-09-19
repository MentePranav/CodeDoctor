import { z } from "zod";

export const healthStatusEnum = z.enum(["HEALTHY", "WARNING", "ERROR", "UNKNOWN"]);

export const healthDimensionTypeEnum = z.enum([
  "syntax",
  "logic",
  "memory",
  "readability",
  "efficiency",
]);

export const evidenceSourceEnum = z.enum([
  "compiler",
  "runtime",
  "static_analysis",
  "ai_inference",
  "execution",
]);

export const evidenceSeverityEnum = z.enum(["info", "warning", "error"]);

export const healthEvidenceSchema = z.object({
  source: evidenceSourceEnum,
  message: z.string().min(1).max(1000),
  severity: evidenceSeverityEnum,
  location: z
    .object({
      line: z.number().int().positive().optional(),
      column: z.number().int().positive().optional(),
    })
    .optional(),
});

export const healthDimensionSchema = z.object({
  dimension: healthDimensionTypeEnum,
  status: healthStatusEnum,
  summary: z.string().min(1).max(1000),
  evidence: z.array(healthEvidenceSchema),
  confidence: z.number().min(0).max(1).optional(),
  limitations: z.array(z.string().max(500)).optional(),
});

export const primaryIssueSchema = z.object({
  title: z.string().min(1).max(200),
  explanation: z.string().min(1).max(1000),
  severity: z.enum(["info", "warning", "error"]),
  underlyingConcept: z.string().max(100).optional(),
});

export const codeHealthReportSchema = z.object({
  id: z.string().min(1),
  submissionId: z.string().uuid(),
  userId: z.string().min(1),
  overallStatus: healthStatusEnum,
  dimensions: z.array(healthDimensionSchema),
  primaryIssue: primaryIssueSchema.optional(),
  recommendations: z.array(z.string().min(1).max(500)),
  generatedAt: z.date(),
});

export const codeHealthRequestSchema = z.object({
  submissionId: z.string().uuid("Invalid submission ID format (must be a valid UUID)"),
});

export type CodeHealthRequestInput = z.infer<typeof codeHealthRequestSchema>;

/**
 * Untrusted AI Output Validation Schema for Code Health Inferences
 */
export const aiCodeHealthResponseSchema = z.object({
  readabilityStatus: healthStatusEnum,
  readabilitySummary: z.string().min(5).max(500),
  readabilityObservations: z.array(z.string().max(300)).max(5).optional(),

  efficiencyStatus: healthStatusEnum,
  efficiencySummary: z.string().min(5).max(500),
  efficiencyObservations: z.array(z.string().max(300)).max(5).optional(),

  logicConcern: z
    .object({
      detected: z.boolean(),
      summary: z.string().max(500).optional(),
      severity: z.enum(["info", "warning", "error"]).optional(),
    })
    .optional(),

  memoryConcern: z
    .object({
      detected: z.boolean(),
      summary: z.string().max(500).optional(),
      severity: z.enum(["info", "warning", "error"]).optional(),
    })
    .optional(),

  recommendations: z.array(z.string().min(5).max(300)).min(1).max(5),
});

export type AICodeHealthResponse = z.infer<typeof aiCodeHealthResponseSchema>;
