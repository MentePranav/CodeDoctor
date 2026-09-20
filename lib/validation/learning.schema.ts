import { z } from "zod";

export const learningEventTypeSchema = z.enum([
  "ATTEMPT",
  "INDEPENDENT_SUCCESS",
  "ASSISTED_SUCCESS",
  "SOLUTION_REVEALED_SUCCESS",
  "FAILURE",
  "HINT_REQUEST",
  "SOLUTION_REVEAL",
]);

export const recordLearningEventSchema = z.object({
  topicId: z.string().min(1, "Topic ID is required").max(64),
  eventType: learningEventTypeSchema,
  submissionId: z.string().uuid("Invalid submission ID format").optional(),
  diagnosisId: z.string().uuid("Invalid diagnosis ID format").optional(),
  hintLevel: z.number().int().min(1).max(5).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const topicKnowledgeQuerySchema = z.object({
  topicId: z.string().min(1).max(64).optional(),
});

export type RecordLearningEventSchemaInput = z.infer<typeof recordLearningEventSchema>;
