import { z } from "zod";

/**
 * Environment variable schema validation using Zod.
 * Enforces strong type safety and prevents runtime misconfigurations.
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_APP_NAME: z.string().default("CodeDoctor"),

  // Database & Supabase Configuration
  DATABASE_URL: z.string().optional(),
  SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  AI_API_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  AI_MODEL_NAME: z.string().default("gemini-2.5-flash"),
  REMOTE_EXECUTION_SERVICE_URL: z.string().url().optional(),
  REMOTE_EXECUTION_SERVICE_SECRET: z.string().optional(),
  EXECUTION_RUNNER_URL: z.string().url().optional(),
  EXECUTION_RUNNER_AUTH_TOKEN: z.string().optional(),
  CODEDOCTOR_DEMO_MODE: z.string().optional(),
  NEXT_PUBLIC_CODEDOCTOR_DEMO_MODE: z.string().optional(),
  RATE_LIMIT_MAX_REQUESTS_PER_MINUTE: z
    .string()
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().positive())
    .default("60"),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Validates and extracts current environment variables safely.
 */
export function validateEnv(customEnv?: Record<string, string | undefined>): Env {
  const envToValidate = customEnv || process.env;
  const result = envSchema.safeParse(envToValidate);

  if (!result.success) {
    const errorDetails = result.error.errors
      .map((err) => `${err.path.join(".")}: ${err.message}`)
      .join(", ");
    throw new Error(`Environment validation failed: ${errorDetails}`);
  }

  return result.data;
}

// Lazy-initialized environment singleton
let _env: Env | null = null;

export function getEnv(): Env {
  if (!_env) {
    _env = validateEnv();
  }
  return _env;
}
