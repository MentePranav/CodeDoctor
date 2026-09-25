import { z } from "zod";
import { EXECUTION_CONSTRAINTS } from "@/config/constants";
import { supportedLanguagesEnum } from "./submission.schema";


export const executionLimitsSchema = z.object({
  timeoutMs: z.number().int().min(500).max(30000).default(EXECUTION_CONSTRAINTS.DEFAULT_TIMEOUT_MS),
  memoryLimitMb: z.number().int().min(16).max(512).default(64),
  maxOutputBytes: z.number().int().min(100).max(100000).default(EXECUTION_CONSTRAINTS.MAX_OUTPUT_LENGTH),
});

export const remoteExecutionRequestSchema = z.object({
  executionId: z.string().min(1, "executionId is required"),
  language: supportedLanguagesEnum,
  sourceCode: z
    .string()
    .min(1, "Source code cannot be empty")
    .max(EXECUTION_CONSTRAINTS.MAX_SOURCE_CODE_BYTES),
  stdin: z
    .string()
    .max(EXECUTION_CONSTRAINTS.MAX_STDIN_BYTES)
    .default(""),
  limits: executionLimitsSchema.default({
    timeoutMs: EXECUTION_CONSTRAINTS.DEFAULT_TIMEOUT_MS,
    memoryLimitMb: 64,
    maxOutputBytes: EXECUTION_CONSTRAINTS.MAX_OUTPUT_LENGTH,
  }),
});

export const executionStatusEnum = z.enum([
  "completed",
  "compile_error",
  "runtime_error",
  "time_limit_exceeded",
  "memory_limit_exceeded",
  "system_error",
]);

export const remoteExecutionResponseSchema = z.object({
  status: executionStatusEnum,
  stdout: z.string().default(""),
  stderr: z.string().default(""),
  exitCode: z.number().int().nullable().default(null),
  executionDurationMs: z.number().nonnegative().nullable().default(null),
  memoryUsageKb: z.number().nonnegative().nullable().default(null),
  timedOut: z.boolean().optional().default(false),
  memoryExceeded: z.boolean().optional().default(false),
  signal: z.string().nullable().optional().default(null),
});

export type RemoteExecutionRequest = z.infer<typeof remoteExecutionRequestSchema>;
export type RemoteExecutionResponse = z.infer<typeof remoteExecutionResponseSchema>;
