# CodeDoctor — Docker Sandbox Architecture & Live Security Test Protocol

## 1. Sandbox Architecture Overview

CodeDoctor employs a dedicated, fail-closed containerized execution architecture for compiling and running untrusted user C code.

```text
Browser Client
    │
    ▼
Authenticated Next.js API Route (/api/execution/run)
    │
    ▼
ExecutionService (Input Validation, Owner Binding, Concurrency Guard)
    │
    ▼
IExecutionBackend
    ├─► DockerSandboxExecutionBackend (When Docker daemon is active)
    └─► UnavailableSandboxBackend (Fail-closed fallback when Docker is absent)
```

---

## 2. Hardened Container Security Controls

When invoked, `DockerSandboxExecutionBackend` constructs strict Docker CLI execution arguments using `buildDockerRunArgs()` in `lib/execution/docker-sandbox.ts`:

| Security Control | Docker Flag / Parameter | Security Purpose |
|---|---|---|
| **Unprivileged User** | `--user 10001:10001` | Program executes under non-root user `sandbox` inside container. |
| **Read-Only Root Filesystem** | `--read-only` | Root filesystem `/` is mounted read-only; prevents malware persistence or system binary modification. |
| **Network Isolation** | `--network none` | Disables network stack entirely; prevents outbound data exfiltration, reverse shells, or LAN scanning. |
| **Dropped Capabilities** | `--cap-drop ALL` | Strips all Linux capabilities (e.g. `CAP_SYS_ADMIN`, `CAP_NET_RAW`, `CAP_SYS_PTRACE`). |
| **No Privilege Escalation** | `--security-opt no-new-privileges` | Prevents child processes from gaining additional privileges via `setuid`/`setgid` binaries. |
| **Memory Limit** | `--memory 256m --memory-swap 256m` | Hard 256 MB RAM ceiling; kills container if exceeded (OOM killer defense). |
| **CPU Core Limit** | `--cpus 1.0` | Restricts CPU usage to at most 1 full core; prevents CPU starvation attacks. |
| **PID Limit** | `--pids-limit 32` | Limits maximum concurrent processes/threads to 32; neutralizes fork bombs. |
| **Ephemeral Workspace** | `--tmpfs /workspace:rw,nosuid,size=64m` | Temporary memory-backed writable workspace (64 MB); `nosuid` prevents suid execution. |
| **Ephemeral Temp Directory** | `--tmpfs /tmp:rw,nosuid,size=16m` | Temporary scratch directory (16 MB); `nosuid` enforced. |
| **Auto Cleanup** | `--rm` | Container is automatically destroyed upon termination. |

---

## 3. Adversarial Test Scenarios (14-Point Matrix)

The following adversarial matrix specifies expected behavior under hostile submissions:

1. **Normal C Program**: Compiles and executes cleanly; returns stdout and exit code 0.
2. **Compilation Error**: Intentionally malformed syntax; compiler outputs errors; exits with status `compile_error`.
3. **Runtime Error**: Division by zero or null pointer dereference; terminates with runtime signal (SIGFPE/SIGSEGV).
4. **Infinite Loop**: `while(1) {}`; wall-clock timer terminates container at 3.0s with status `time_limit_exceeded`.
5. **Output Flood**: Infinite `printf` loop; output stream clamped to 10,000 characters without memory exhaustion.
6. **Memory Exhaustion**: Large `malloc` allocation exceeding 256 MB; terminated safely by container memory limit.
7. **PID / Fork Bomb Defense**: Recursive process spawning; blocked at 32 PIDs limit without host degradation.
8. **Network Exfiltration**: Code attempting socket creation, DNS lookup, or HTTP connection fails immediately (`--network none`).
9. **Host Filesystem Access**: Attempts to open `/etc/shadow`, `/root`, or host paths fail (`--read-only` and zero host volume mounts).
10. **Environment Secret Leakage**: `getenv()` for `GEMINI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` returns `NULL`.
11. **Filesystem Write Escape**: Attempts to write to `/usr`, `/bin`, or `/etc` fail with `Read-only file system`.
12. **Container Cleanup**: No stale Docker containers or runner processes remain in `docker ps -a` after execution.
13. **Concurrency Guard**: Simultaneous execution attempts beyond per-user (2) or global (5) limits are queued or throttled.
14. **Host Command Injection**: Submissions containing shell metacharacters (`; rm -rf /`, `$(whoami)`) are delimited inside stdin/source files and never interpreted by the host shell.

---

## 4. Current Verification Status

| Component | Status | Operational Note |
|---|---|---|
| **Container Configuration Specs** | `CONFIG_VERIFIED` | Unit tests verify `buildDockerRunArgs()` generates all required security flags. |
| **Fail-Closed Boundary Logic** | `TEST_VERIFIED` | Unit and E2E tests verify `UnavailableSandboxBackend` safely intercepts requests. |
| **Live Docker Execution** | `BLOCKED / NOT VERIFIED` | Development host is Windows without active Docker CLI, Docker daemon, or WSL2 container runtime. System safely halts in fail-closed mode. |
