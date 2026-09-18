import { z } from "zod";
import { SUPPORTED_LANGUAGES, EXECUTION_CONSTRAINTS } from "@/config/constants";

export const supportedLanguagesEnum = z.enum(SUPPORTED_LANGUAGES);

export const createSubmissionSchema = z.object({
  language: supportedLanguagesEnum,
  sourceCode: z
    .string()
    .min(1, "Source code cannot be empty")
    .max(
      EXECUTION_CONSTRAINTS.MAX_SOURCE_CODE_BYTES,
      `Source code exceeds maximum size limit of ${EXECUTION_CONSTRAINTS.MAX_SOURCE_CODE_BYTES / 1024} KB`
    ),
  input: z
    .string()
    .max(
      EXECUTION_CONSTRAINTS.MAX_STDIN_BYTES,
      `Input exceeds maximum size limit of ${EXECUTION_CONSTRAINTS.MAX_STDIN_BYTES / 1024} KB`
    )
    .optional()
    .default(""),
});

export type CreateSubmissionInput = z.input<typeof createSubmissionSchema>;
export type CreateSubmissionOutput = z.infer<typeof createSubmissionSchema>;
