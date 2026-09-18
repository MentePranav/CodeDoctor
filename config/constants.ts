/**
 * CodeDoctor System Constants & Configuration Limits
 */

export const APP_CONFIG = {
  name: "CodeDoctor",
  version: "0.1.0",
  description: "AI debugging and programming-learning platform",
  tagline: "An AI that doesn't just fix your code. It diagnoses why you're stuck and teaches you how to fix it yourself.",
} as const;

export const SUPPORTED_LANGUAGES = [
  "python",
  "javascript",
  "typescript",
  "java",
  "cpp",
  "c",
  "rust",
  "go",
] as const;

export const EXECUTION_CONSTRAINTS = {
  /** Maximum source code size allowed (64 KB) */
  MAX_SOURCE_CODE_BYTES: 64 * 1024,
  /** Maximum standard input size allowed (32 KB) */
  MAX_STDIN_BYTES: 32 * 1024,
  /** Default execution timeout limit (5,000 milliseconds) */
  DEFAULT_TIMEOUT_MS: 5000,
  /** Hard maximum execution timeout limit (15,000 milliseconds) */
  MAX_TIMEOUT_MS: 15000,
  /** Peak memory limit in MB */
  DEFAULT_MEMORY_LIMIT_MB: 256,
  /** Output truncation limit in characters to prevent log flooding */
  MAX_OUTPUT_LENGTH: 10000,
} as const;

export const SECURITY_LIMITS = {
  MAX_REQUESTS_PER_MINUTE: 60,
  MAX_DIAGNOSES_PER_HOUR: 30,
} as const;
