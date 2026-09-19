import { z } from "zod";

export const progressiveHintLevelSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);

export const hintLevelEnum = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);

/**
 * Untrusted AI Output Validation Schema for Progressive Hints (Levels 1 to 4)
 * Enforces length bounds: min 5 chars, max 1000 chars to avoid prompt dumping / essays.
 */
export const aiHintResponseSchema = z.object({
  level: progressiveHintLevelSchema,
  content: z.string().min(5, "Hint must be at least 5 characters").max(1000, "Hint must not exceed 1000 characters"),
  concept: z.string().min(1).max(100).optional(),
});

export type AIHintResponse = z.infer<typeof aiHintResponseSchema>;

/**
 * Untrusted AI Output Validation Schema for Solution Reveal
 */
export const aiSolutionRevealResponseSchema = z.object({
  solutionCode: z.string().min(1, "Solution code cannot be empty").max(5000, "Solution code cannot exceed 5000 characters"),
  explanation: z.string().min(5, "Explanation must be at least 5 characters").max(2000, "Explanation cannot exceed 2000 characters"),
  concept: z.string().min(1).max(100).optional(),
});

export type AISolutionRevealResponse = z.infer<typeof aiSolutionRevealResponseSchema>;

/**
 * Client Request Validation Schema for POST /api/hints
 */
export const requestHintRequestSchema = z.object({
  diagnosisId: z.string().uuid("Invalid diagnosis ID format (must be a valid UUID)"),
  level: progressiveHintLevelSchema,
});

export type RequestHintRequestInput = z.infer<typeof requestHintRequestSchema>;

/**
 * Client Request Validation Schema for POST /api/hints/reveal-solution
 */
export const revealSolutionRequestSchema = z.object({
  diagnosisId: z.string().uuid("Invalid diagnosis ID format (must be a valid UUID)"),
});

export type RevealSolutionRequestInput = z.infer<typeof revealSolutionRequestSchema>;

// Backward-compatibility aliases
export const aiHintGenerationResponseSchema = z.object({
  hintLevel: hintLevelEnum,
  hintText: z.string().min(5).max(1000),
});
export const unlockHintRequestSchema = z.object({
  diagnosisId: z.string().uuid("Invalid diagnosis ID format"),
  hintLevel: hintLevelEnum,
});
export type UnlockHintRequestInput = z.infer<typeof unlockHintRequestSchema>;

