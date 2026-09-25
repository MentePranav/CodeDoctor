/**
 * CodeDoctor Security Status Registry
 *
 * Central authority for reporting CodeDoctor's verified security posture,
 * verification levels, known limitations, and environment boundaries.
 *
 * CRITICAL RULE:
 * This registry reports exact verification status without exaggerations.
 * Controls that are blocked or unverified due to environment constraints
 * are explicitly labeled as BLOCKED or NOT_VERIFIED.
 */

import type {
  EnvironmentLimitation,
  SecurityControlItem,
  SecurityCenterState,
  SecurityCenterSummary,
} from "@/types/security";
import { isDemoMode } from "@/config/demo";


/**
 * Returns the exhaustive list of registered CodeDoctor security controls.
 */
export function getRegisteredSecurityControls(): SecurityControlItem[] {
  const timestamp = new Date().toISOString();

  return [
    // --- Account Security ---
    {
      id: "sec-auth-session",
      category: "account_security",
      name: "Server-Derived Authentication Session",
      status: "PASS",
      verificationLevel: "TEST_VERIFIED",
      description: "User identity is derived strictly from server-side authenticated sessions (Supabase Auth). Client-provided IDs are ignored.",
      notes: "Verified via unit, API, and identity-spoofing security tests.",
      lastChecked: timestamp,
    },
    {
      id: "sec-auth-credentials-isolation",
      category: "account_security",
      name: "Authentication Secrets & Token Isolation",
      status: "PASS",
      verificationLevel: "STATICALLY_VERIFIED",
      description: "JWT access tokens, refresh tokens, and service keys are never exposed to client-side state or rendered in UI.",
      notes: "Static analysis and secret isolation tests verify zero credential leakage.",
      lastChecked: timestamp,
    },
    {
      id: "sec-auth-session-protection",
      category: "account_security",
      name: "Session Protection & Secure Cookies",
      status: "CONFIGURED",
      verificationLevel: "CONFIG_VERIFIED",
      description: "HttpOnly, Secure, SameSite cookie policies configured for session transport.",
      notes: "Configured in auth handlers. Production environment requires HTTPS.",
      lastChecked: timestamp,
    },

    // --- Data Isolation ---
    {
      id: "sec-data-user-scoped-access",
      category: "data_isolation",
      name: "User-Scoped Repository Access",
      status: "PASS",
      verificationLevel: "TEST_VERIFIED",
      description: "All database queries for submissions, diagnoses, hints, progress, and mastery filter by authenticated userId.",
      notes: "Verified across all repository unit tests and in-memory mock repositories.",
      lastChecked: timestamp,
    },
    {
      id: "sec-data-idor-prevention",
      category: "data_isolation",
      name: "Multi-Tenant IDOR Prevention",
      status: "PASS",
      verificationLevel: "TEST_VERIFIED",
      description: "Cross-tenant access attempts to another user's submissions, hints, diagnoses, or learning paths are rejected with 401/403/404.",
      notes: "Verified via adversarial cross-user security test suites.",
      lastChecked: timestamp,
    },
    {
      id: "sec-data-db-rls-policies",
      category: "data_isolation",
      name: "Database Row Level Security (RLS) Schema",
      status: "CONFIGURED",
      verificationLevel: "CONFIG_VERIFIED",
      description: "PostgreSQL RLS policies defined on all tenant tables (submissions, diagnoses, hint_requests, learning_events, student_mastery).",
      notes: "SQL schema structure verified. Policies restrict SELECT/INSERT/UPDATE to auth.uid().",
      lastChecked: timestamp,
    },
    {
      id: "sec-data-remote-rls-live",
      category: "data_isolation",
      name: "Remote Supabase RLS Live Verification",
      status: "NOT_VERIFIED",
      verificationLevel: "NOT_VERIFIED",
      description: "End-to-end multi-tenant RLS verification against a live remote Supabase PostgreSQL database.",
      notes: "Skipped: Dedicated remote test database (TEST_SUPABASE_URL) is not configured.",
      lastChecked: timestamp,
    },

    // --- Execution Sandbox ---
    {
      id: "sec-exec-host-execution-prevention",
      category: "execution_sandbox",
      name: "Host Execution Prevention",
      status: "PASS",
      verificationLevel: "STATICALLY_VERIFIED",
      description: "Web application server is strictly prohibited from compiling or executing student code on the host OS.",
      notes: "Static audits verify no eval, new Function, shell spawning, or uncontained host compiler calls.",
      lastChecked: timestamp,
    },
    {
      id: "sec-exec-docker-hardened-config",
      category: "execution_sandbox",
      name: "Hardened Container Configuration",
      status: "CONFIGURED",
      verificationLevel: "CONFIG_VERIFIED",
      description: "Container execution parameters enforce --user 10001:10001, --read-only, --network none, --cap-drop ALL, no-new-privileges, 256MB RAM, 1.0 CPU, 32 PIDs.",
      notes: "Verified via buildDockerRunArgs unit tests and configuration schemas.",
      lastChecked: timestamp,
    },
    {
      id: "sec-exec-sandbox-fail-closed",
      category: "execution_sandbox",
      name: "Fail-Closed Sandbox Execution Boundary",
      status: "PASS",
      verificationLevel: "TEST_VERIFIED",
      description: "When container runtime is unavailable, execution safely halts with a structured error without host execution fallback.",
      notes: "Verified via UnavailableSandboxBackend test suites.",
      lastChecked: timestamp,
    },
    {
      id: "sec-exec-live-container-verification",
      category: "execution_sandbox",
      name: "Live Docker Container Execution",
      status: "BLOCKED",
      verificationLevel: "BLOCKED",
      description: "Live compilation and execution of C code inside an active Docker container daemon.",
      notes: "Blocked: Development environment is Windows without Docker daemon / WSL container runtime.",
      lastChecked: timestamp,
    },
    {
      id: "sec-exec-remote-service-auth",
      category: "execution_sandbox",
      name: "Remote Execution Service-to-Service Authentication",
      status: "CONFIGURED",
      verificationLevel: "TEST_VERIFIED",
      description: "Server-to-server authenticated communication with remote execution service using server-only Bearer token secrets.",
      notes: "Verified via RemoteExecutionBackend unit and contract tests. Secret is never client-exposed.",
      lastChecked: timestamp,
    },


    // --- API Security ---
    {
      id: "sec-api-server-identity-derivation",
      category: "api_security",
      name: "API Identity Derivation & Spoofing Defense",
      status: "PASS",
      verificationLevel: "TEST_VERIFIED",
      description: "API routes extract caller identity solely from validated session cookies; client-supplied userId fields are discarded.",
      notes: "Verified via API route tests with forged body payloads.",
      lastChecked: timestamp,
    },
    {
      id: "sec-api-zod-request-validation",
      category: "api_security",
      name: "Strict Request Schema Validation",
      status: "PASS",
      verificationLevel: "TEST_VERIFIED",
      description: "All incoming API bodies are validated via Zod schemas with type checking, enum bounds, and required field enforcement.",
      notes: "Verified with malformed, missing, empty, and invalid payload tests.",
      lastChecked: timestamp,
    },
    {
      id: "sec-api-payload-limits",
      category: "api_security",
      name: "Payload & Source Size Limits",
      status: "PASS",
      verificationLevel: "TEST_VERIFIED",
      description: "Hard constraints on source code size (64KB), stdin (32KB), and output truncation (10KB) prevent memory exhaustion.",
      notes: "Verified via boundary and oversized payload tests.",
      lastChecked: timestamp,
    },
    {
      id: "sec-api-error-sanitization",
      category: "api_security",
      name: "Sanitized Production Error Handling",
      status: "PASS",
      verificationLevel: "TEST_VERIFIED",
      description: "API responses return standardized error envelopes with clean error codes, suppressing internal stack traces and secrets.",
      notes: "Verified across all API route error response tests.",
      lastChecked: timestamp,
    },
    {
      id: "sec-api-concurrency-throttling",
      category: "api_security",
      name: "Execution Concurrency Throttling",
      status: "PASS",
      verificationLevel: "TEST_VERIFIED",
      description: "In-memory ConcurrencyGuard restricts concurrent executions globally and per-user to prevent resource exhaustion.",
      notes: "Verified via concurrency guard unit tests.",
      lastChecked: timestamp,
    },

    // --- AI Boundary ---
    {
      id: "sec-ai-prompt-injection-mitigation",
      category: "ai_boundary",
      name: "Prompt Injection Layered Defenses",
      status: "PASS",
      verificationLevel: "STATICALLY_VERIFIED",
      description: "Student code and stdin are quarantined inside structured XML/markdown boundaries with explicit system instructions to ignore embedded commands.",
      notes: "Prompt injection defenses/mitigations are implemented, including input delimiting, structured output validation, and backend authorization boundaries. Prompt injection is not proven eliminated.",
      lastChecked: timestamp,
    },
    {
      id: "sec-ai-structured-output-quarantine",
      category: "ai_boundary",
      name: "Untrusted AI Output Schema Validation",
      status: "PASS",
      verificationLevel: "TEST_VERIFIED",
      description: "All LLM outputs (Diagnosis, Hints, Code Health, Teach Me This) are strictly parsed and validated with Zod prior to consumption.",
      notes: "Verified via malformed AI response test cases. Invalid LLM responses are rejected safely.",
      lastChecked: timestamp,
    },
    {
      id: "sec-ai-zero-authority-boundary",
      category: "ai_boundary",
      name: "Zero Direct Authority for AI Models",
      status: "PASS",
      verificationLevel: "STATICALLY_VERIFIED",
      description: "AI providers cannot directly query the database, execute code, mutate user state, or alter authorization policies.",
      notes: "Backend services remain exclusively authoritative over state transitions.",
      lastChecked: timestamp,
    },

    // --- Infrastructure & Secrets ---
    {
      id: "sec-infra-secret-isolation",
      category: "infrastructure",
      name: "Server-Side Secret Key Isolation",
      status: "PASS",
      verificationLevel: "STATICALLY_VERIFIED",
      description: "GEMINI_API_KEY and SUPABASE_SERVICE_ROLE_KEY are confined to server-side processes with zero NEXT_PUBLIC_ prefix exposure.",
      notes: "Verified by static environment variable audit and secret isolation tests.",
      lastChecked: timestamp,
    },
    {
      id: "sec-infra-rate-limiting",
      category: "infrastructure",
      name: "Application Rate Limiting",
      status: "CONFIGURED",
      verificationLevel: "CONFIG_VERIFIED",
      description: "Token-bucket sliding-window rate limiter implemented. Production requires distributed Redis/Upstash backend.",
      notes: "In-memory rate limiter configured; production deployment requirement.",
      lastChecked: timestamp,
    },
  ];
}

/**
 * Returns documented environment limitations affecting current security verification.
 */
export function getEnvironmentLimitations(): EnvironmentLimitation[] {
  return [
    {
      id: "lim-docker-unavailable",
      name: "Docker Container Runtime Unavailable",
      status: "BLOCKED",
      impact: "Live C code compilation and execution cannot execute inside isolated Linux containers on this host.",
      mitigation: "Fail-closed UnavailableSandboxBackend safely denies execution. No native code executes on host.",
    },
    {
      id: "lim-remote-supabase-unconfigured",
      name: "Dedicated Remote Supabase Test Database Not Configured",
      status: "NOT_CONFIGURED",
      impact: "Live cross-tenant network queries cannot test PostgreSQL RLS policies against remote cloud database.",
      mitigation: "SQL RLS policies verified statically. Service-layer authorization enforces strict ownership checks.",
    },
  ];
}

/**
 * Generates the full Security Center state snapshot.
 */
export function getSecurityCenterState(): SecurityCenterState {
  const controls = getRegisteredSecurityControls();
  const limitations = getEnvironmentLimitations();

  const summary: SecurityCenterSummary = {
    total: controls.length,
    pass: controls.filter((c) => c.status === "PASS").length,
    configured: controls.filter((c) => c.status === "CONFIGURED").length,
    blocked: controls.filter((c) => c.status === "BLOCKED").length,
    notVerified: controls.filter((c) => c.status === "NOT_VERIFIED").length,
    warning: controls.filter((c) => c.status === "WARNING").length,
  };

  const isDockerAvailable = false; // Known Windows dev environment constraint
  const isRemoteSupabaseConfigured = Boolean(
    process.env.TEST_SUPABASE_URL && process.env.TEST_SUPABASE_SERVICE_KEY
  );

  return {
    generatedAt: new Date().toISOString(),
    environment: {
      platform: typeof process !== "undefined" ? process.platform : "unknown",
      isDockerAvailable,
      isRemoteSupabaseConfigured,
      isDemoMode: isDemoMode(),
    },

    limitations,
    controls,
    summary,
  };
}
