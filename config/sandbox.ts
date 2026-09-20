/**
 * CodeDoctor Secure Execution Sandbox Configuration
 *
 * Defines hard resource constraints, security boundaries, container policies,
 * and concurrency limits for untrusted code execution.
 *
 * CRITICAL SECURITY INVARIANT:
 * These limits are server-controlled. The client cannot override container policies,
 * timeouts, or memory limits.
 */

export const SANDBOX_CONFIG = {
  /** Docker image tag pinned for C code execution */
  IMAGE: "codedoctor-sandbox-c:latest",

  /** Maximum compilation time before killing compiler process (3,000 ms) */
  COMPILE_TIMEOUT_MS: 3000,

  /** Maximum program execution time before killing container (3,000 ms) */
  RUNTIME_TIMEOUT_MS: 3000,

  /** Hard memory limit for the container in megabytes (256 MB) */
  MEMORY_LIMIT_MB: 256,

  /** CPU core limit quota (1.0 CPU) */
  CPU_LIMIT: 1.0,

  /** Maximum number of processes/threads allowed inside container (fork-bomb defense) */
  PIDS_LIMIT: 32,

  /** Ephemeral tmpfs workspace size */
  TMPFS_WORKSPACE_SIZE: "64m",

  /** Ephemeral tmpfs /tmp size */
  TMPFS_TMP_SIZE: "16m",

  /** Non-root UID and GID for unprivileged execution */
  NON_ROOT_USER: "10001:10001",

  /** Maximum combined output characters to capture (10,000 chars) */
  MAX_OUTPUT_CHARS: 10000,

  /** Maximum global simultaneous container executions */
  MAX_GLOBAL_CONCURRENT_EXECUTIONS: 5,

  /** Maximum simultaneous container executions per authenticated user */
  MAX_USER_CONCURRENT_EXECUTIONS: 2,

  /** Maximum source code size in bytes (64 KB) */
  MAX_SOURCE_BYTES: 64 * 1024,

  /** Maximum standard input size in bytes (32 KB) */
  MAX_STDIN_BYTES: 32 * 1024,
} as const;
