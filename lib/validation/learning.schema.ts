import { z } from "zod";

export const updateTopicMasterySchema = z.object({
  conceptId: z.string().min(1).max(100),
  isIndependentSuccess: z.boolean(),
  isAssistedSuccess: z.boolean(),
  evidenceDelta: z.number().int().positive().default(1),
});

export type UpdateTopicMasteryInput = z.infer<typeof updateTopicMasterySchema>;
