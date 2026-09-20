/**
 * CodeDoctor Docker Sandbox Execution Backend
 *
 * Implements hardened, isolated container execution for untrusted C code.
 *
 * NON-NEGOTIABLE SECURITY INVARIANTS:
 * 1. Untrusted user code NEVER executes directly on the application server or host OS.
 * 2. If Docker / container runtime is unavailable, code execution is safely rejected.
 *    CodeDoctor will NEVER fall back to executing untrusted code on the Windows host.
 * 3. Containers run with unprivileged UID, read-only root, network disabled, capabilities dropped,
 *    and hard limits on CPU, memory, PIDs, time, and output.
 */

import { spawn } from "child_process";
import { SANDBOX_CONFIG } from "@/config/sandbox";
import type {
  ExecutionRequest,
  ExecutionResponse,
  IExecutionBackend,
} from "./sandbox";
import { EXECUTION_CONSTRAINTS } from "@/config/constants";

export interface DockerSandboxStatus {
  available: boolean;
  runtime: string;
  reason?: string;
}

/**
 * Builds the strict, hardened Docker command-line arguments for isolated execution.
 */
export function buildDockerRunArgs(options: {
  containerName: string;
  memoryMb?: number;
}): string[] {
  const memory = options.memoryMb || SANDBOX_CONFIG.MEMORY_LIMIT_MB;

  return [
    "run",
    "--rm",
    "--name",
    options.containerName,
    "--user",
    SANDBOX_CONFIG.NON_ROOT_USER,
    "--read-only",
    "--network",
    "none",
    "--cap-drop",
    "ALL",
    "--security-opt",
    "no-new-privileges",
    "--memory",
    `${memory}m`,
    "--memory-swap",
    `${memory}m`,
    "--cpus",
    String(SANDBOX_CONFIG.CPU_LIMIT),
    "--pids-limit",
    String(SANDBOX_CONFIG.PIDS_LIMIT),
    "--tmpfs",
    `/workspace:rw,nosuid,size=${SANDBOX_CONFIG.TMPFS_WORKSPACE_SIZE}`,
    "--tmpfs",
    `/tmp:rw,nosuid,size=${SANDBOX_CONFIG.TMPFS_TMP_SIZE}`,
    "-i",
    SANDBOX_CONFIG.IMAGE,
  ];
}

/**
 * Checks whether Docker CLI and daemon are accessible in the current environment.
 */
export async function checkDockerAvailability(): Promise<DockerSandboxStatus> {
  return new Promise((resolve) => {
    try {
      const proc = spawn("docker", ["version", "--format", "{{.Server.Version}}"], {
        stdio: ["ignore", "pipe", "pipe"],
        shell: false,
      });

      let stdout = "";
      proc.stdout.on("data", (data) => {
        stdout += data.toString();
      });

      proc.on("error", (err) => {
        resolve({
          available: false,
          runtime: "none",
          reason: `Docker binary not found: ${err.message}`,
        });
      });

      proc.on("close", (code) => {
        if (code === 0 && stdout.trim().length > 0) {
          resolve({
            available: true,
            runtime: "docker",
          });
        } else {
          resolve({
            available: false,
            runtime: "none",
            reason: `Docker daemon not responsive (exit code ${code})`,
          });
        }
      });
    } catch (err: unknown) {
      resolve({
        available: false,
        runtime: "none",
        reason: err instanceof Error ? err.message : "Unknown container error",
      });
    }
  });
}

/**
 * Unavailable Sandbox Backend
 *
 * Deterministically and safely handles execution requests when container runtime is absent.
 * Prevents any accidental native execution on the host OS.
 */
export class UnavailableSandboxBackend implements IExecutionBackend {
  constructor(private readonly reason: string = "Container runtime is not available on this system.") {}

  async execute(request: ExecutionRequest): Promise<ExecutionResponse> {
    const rawStderr =
      `Code execution is currently unavailable.\n` +
      `Reason: ${this.reason}\n` +
      `Language: ${request.language}\n` +
      `Security invariant enforced: Untrusted code execution is prohibited directly on the host.`;

    const maxLen = EXECUTION_CONSTRAINTS.MAX_OUTPUT_LENGTH;
    const truncatedStderr =
      rawStderr.length > maxLen
        ? rawStderr.slice(0, maxLen) + "\n...[output truncated]"
        : rawStderr;

    return {
      status: "system_error",
      stdout: "",
      stderr: truncatedStderr,
      exitCode: null,
      durationMs: null,
      memoryKb: null,
    };
  }
}

/**
 * Docker Sandbox Execution Backend
 *
 * Compiles and runs untrusted C programs inside an ephemeral, non-root, network-isolated container.
 */
export class DockerSandboxExecutionBackend implements IExecutionBackend {
  private dockerStatus: DockerSandboxStatus | null = null;

  async execute(request: ExecutionRequest): Promise<ExecutionResponse> {
    // 1. Verify container runtime availability
    if (!this.dockerStatus) {
      this.dockerStatus = await checkDockerAvailability();
    }

    if (!this.dockerStatus.available) {
      const fallback = new UnavailableSandboxBackend(
        this.dockerStatus.reason || "Docker container runtime is not available."
      );
      return fallback.execute(request);
    }

    const executionId = `cd_sandbox_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const startTime = Date.now();

    // Prepare execution runner script
    // Compiles sourceCode to /workspace/main, then executes /workspace/main with stdin
    const runnerScript = `
cat << 'EOF' > /workspace/main.c
${request.sourceCode}
EOF

gcc -O2 -Wall -Wextra -std=c11 /workspace/main.c -o /workspace/main
COMPILE_EXIT=$?

if [ $COMPILE_EXIT -ne 0 ]; then
  exit 101
fi

/workspace/main << 'EOF'
${request.stdin || ""}
EOF
RUN_EXIT=$?
exit $RUN_EXIT
`;

    const dockerArgs = [
      ...buildDockerRunArgs({
        containerName: executionId,
        memoryMb: request.memoryLimitMb || SANDBOX_CONFIG.MEMORY_LIMIT_MB,
      }),
      "/bin/sh",
      "-c",
      runnerScript,
    ];

    return new Promise((resolve) => {
      let stdout = "";
      let stderr = "";
      let isTerminated = false;
      const timeoutMs = request.timeoutMs || SANDBOX_CONFIG.RUNTIME_TIMEOUT_MS;

      const child = spawn("docker", dockerArgs, {
        stdio: ["ignore", "pipe", "pipe"],
        shell: false,
      });

      // Kill timer
      const timer = setTimeout(() => {
        isTerminated = true;
        try {
          // Forcefully kill container
          spawn("docker", ["rm", "-f", executionId], { shell: false });
        } catch {
          // Ignore cleanup errors
        }
        child.kill("SIGKILL");
      }, timeoutMs);

      child.stdout.on("data", (chunk) => {
        if (stdout.length < SANDBOX_CONFIG.MAX_OUTPUT_CHARS) {
          stdout += chunk.toString();
        }
      });

      child.stderr.on("data", (chunk) => {
        if (stderr.length < SANDBOX_CONFIG.MAX_OUTPUT_CHARS) {
          stderr += chunk.toString();
        }
      });

      child.on("error", (err) => {
        clearTimeout(timer);
        resolve({
          status: "system_error",
          stdout: "",
          stderr: `Container process error: ${err.message}`,
          exitCode: 1,
          durationMs: Date.now() - startTime,
          memoryKb: null,
        });
      });

      child.on("close", (code) => {
        clearTimeout(timer);
        const durationMs = Date.now() - startTime;

        if (isTerminated) {
          return resolve({
            status: "time_limit_exceeded",
            stdout: stdout.slice(0, SANDBOX_CONFIG.MAX_OUTPUT_CHARS),
            stderr: "Execution timed out. Program exceeded wall-clock limit.",
            exitCode: null,
            durationMs,
            memoryKb: null,
          });
        }

        if (code === 101) {
          // Compilation failed
          return resolve({
            status: "compile_error",
            stdout: "",
            stderr: stderr.slice(0, SANDBOX_CONFIG.MAX_OUTPUT_CHARS),
            exitCode: 1,
            durationMs,
            memoryKb: null,
          });
        }

        if (code === 0) {
          return resolve({
            status: "completed",
            stdout: stdout.slice(0, SANDBOX_CONFIG.MAX_OUTPUT_CHARS),
            stderr: stderr.slice(0, SANDBOX_CONFIG.MAX_OUTPUT_CHARS),
            exitCode: 0,
            durationMs,
            memoryKb: null,
          });
        }

        // Runtime error / non-zero exit
        return resolve({
          status: "runtime_error",
          stdout: stdout.slice(0, SANDBOX_CONFIG.MAX_OUTPUT_CHARS),
          stderr: stderr.slice(0, SANDBOX_CONFIG.MAX_OUTPUT_CHARS),
          exitCode: code,
          durationMs,
          memoryKb: null,
        });
      });
    });
  }
}
