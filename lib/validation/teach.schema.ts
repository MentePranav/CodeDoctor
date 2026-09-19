import { z } from "zod";
import { supportedLanguagesEnum } from "./submission.schema";
import { TEACH_CONSTRAINTS } from "@/config/constants";

export const teachDetailLevelEnum = z.enum(["concise", "deep"]);

/**
 * Client Request Validation Schema for POST /api/teach
 */
export const teachRequestSchema = z
  .object({
    submissionId: z
      .string()
      .uuid("Invalid submission ID format (must be a valid UUID)"),
    language: supportedLanguagesEnum,
    selectedCode: z
      .string()
      .min(1, "Selected code cannot be empty.")
      .max(
        TEACH_CONSTRAINTS.MAX_SELECTED_CODE_CHARS,
        `Selected code exceeds maximum limit of ${TEACH_CONSTRAINTS.MAX_SELECTED_CODE_CHARS} characters.`
      ),
    selectionStart: z
      .number()
      .int()
      .min(0, "Selection start index must be non-negative."),
    selectionEnd: z
      .number()
      .int()
      .min(0, "Selection end index must be non-negative."),
    surroundingCode: z
      .string()
      .max(
        TEACH_CONSTRAINTS.MAX_SURROUNDING_CODE_CHARS,
        `Surrounding code exceeds maximum limit of ${TEACH_CONSTRAINTS.MAX_SURROUNDING_CODE_CHARS} characters.`
      )
      .optional(),
    detailLevel: teachDetailLevelEnum.optional().default("concise"),
  })
  .superRefine((data, ctx) => {
    if (typeof data.selectionStart === "number" && typeof data.selectionEnd === "number") {
      if (data.selectionEnd < data.selectionStart) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["selectionEnd"],
          message: "Selection end index must be greater than or equal to start index.",
        });
      }
    }
  });

export type TeachRequestInput = z.infer<typeof teachRequestSchema>;

/**
 * Untrusted AI Output Validation Schema for Teach Me This Explanations
 */
export const aiTeachResponseSchema = z.object({
  explanation: z
    .string()
    .min(5, "Explanation must be at least 5 characters.")
    .max(
      TEACH_CONSTRAINTS.MAX_EXPLANATION_CHARS,
      `Explanation exceeds maximum limit of ${TEACH_CONSTRAINTS.MAX_EXPLANATION_CHARS} characters.`
    ),
  keyPoints: z
    .array(
      z
        .string()
        .min(2, "Key point must be at least 2 characters.")
        .max(
          TEACH_CONSTRAINTS.MAX_KEY_POINT_CHARS,
          `Key point exceeds ${TEACH_CONSTRAINTS.MAX_KEY_POINT_CHARS} characters.`
        )
    )
    .min(1, "At least one key point is required.")
    .max(
      TEACH_CONSTRAINTS.MAX_KEY_POINTS,
      `Key points list cannot exceed ${TEACH_CONSTRAINTS.MAX_KEY_POINTS} items.`
    ),
  example: z
    .string()
    .max(
      TEACH_CONSTRAINTS.MAX_EXAMPLE_CHARS,
      `Example exceeds maximum limit of ${TEACH_CONSTRAINTS.MAX_EXAMPLE_CHARS} characters.`
    )
    .optional(),
  commonMistake: z
    .string()
    .max(
      TEACH_CONSTRAINTS.MAX_COMMON_MISTAKE_CHARS,
      `Common mistake exceeds maximum limit of ${TEACH_CONSTRAINTS.MAX_COMMON_MISTAKE_CHARS} characters.`
    )
    .optional(),
});

export type AITeachResponse = z.infer<typeof aiTeachResponseSchema>;
