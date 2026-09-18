import { z } from "zod";

export const hintLevelEnum = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);

export const aiHintGenerationResponseSchema = z.object({
  hintLevel: hintLevelEnum,
  hintText: z.string().min(5).max(1000),
});

export const unlockHintRequestSchema = z.object({
  diagnosisId: z.string().uuid("Invalid diagnosis ID format"),
  hintLevel: hintLevelEnum,
});

export type UnlockHintRequestInput = z.infer<typeof unlockHintRequestSchema>;
