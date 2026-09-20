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

export const TEACH_CONSTRAINTS = {
  /** Maximum selected code length allowed for teaching explanation (2,000 characters) */
  MAX_SELECTED_CODE_CHARS: 2000,
  /** Maximum surrounding contextual code length allowed (4,000 characters) */
  MAX_SURROUNDING_CODE_CHARS: 4000,
  /** Maximum length for explanation text (1,200 characters) */
  MAX_EXPLANATION_CHARS: 1200,
  /** Maximum number of key pedagogical points */
  MAX_KEY_POINTS: 5,
  /** Maximum length of a single key point (300 characters) */
  MAX_KEY_POINT_CHARS: 300,
  /** Maximum length of code example text (800 characters) */
  MAX_EXAMPLE_CHARS: 800,
  /** Maximum length of common mistake explanation (500 characters) */
  MAX_COMMON_MISTAKE_CHARS: 500,
} as const;

export const MASTERY_CONFIG = {
  /** Deterministic evidence weights for positive and negative learning events */
  WEIGHTS: {
    INDEPENDENT_SUCCESS: 1.0,
    HINT_1_SUCCESS: 0.7,
    HINT_2_SUCCESS: 0.5,
    HINT_3_SUCCESS: 0.35,
    HINT_4_SUCCESS: 0.2,
    SOLUTION_REVEAL_SUCCESS: 0.05,
    FAILURE: 0.35,
  },
  /** Laplace-style baseline prior to prevent small-sample overfitting */
  BASELINE_EVIDENCE: 1.0,
  /** Minimum recency weight multiplier for oldest events (linear interpolation up to 1.0) */
  RECENCY_DECAY_MIN: 0.5,
  /** Thresholds for evidence sufficiency / confidence classification */
  CONFIDENCE_THRESHOLDS: {
    LOW_MAX: 2, // 0 to 2 events -> low
    MODERATE_MAX: 7, // 3 to 7 events -> moderate
    // 8+ events -> high
  },
  /** Benchmark score for a topic to be deemed satisfied / mastered (0.65 = 65%) */
  MASTERY_THRESHOLD: 0.65,
} as const;
