# CodeDoctor — Live Sandbox Security Test Results

## 1. Scope & Execution Boundary

This document records the results of the 16-point container sandbox security and adversarial execution assessment conducted during Phase 17.

```text
Browser Client
    │
    ▼
Next.js Authenticated API (/api/execution/run)
    │
    ▼
ExecutionService (Validation, Concurrency Guard, Size Bounds)
    │
    ▼
IExecutionBackend
    ├─► DockerSandboxExecutionBackend (When Docker daemon is active)
    └─► UnavailableSandboxBackend (Fail-Closed: Active on current host)
```

---

## 2. 16-Point Security & Adversarial Test Matrix

| # | Test Scenario | Expected Hardened Behavior | Observed Host Behavior | Verification Status |
|---|---|---|---|---|
| 1 | **Docker Availability** | Docker CLI, daemon, and container runtime present. | `docker` CLI not found; WSL not installed; daemon inaccessible. | **BLOCKED / NOT PRESENT** |
| 2 | **Image Build** | Builds unprivileged Alpine 3.20 + GCC container image (`codedoctor-sandbox-c`). | Cannot execute `docker build` without container daemon. | **BLOCKED** |
| 3 | **Hello World Execution** | Compiles and executes normal C program; returns stdout and exit code 0. | Intercepted by `UnavailableSandboxBackend`; returns `system_error`. | **BLOCKED (Fail-Closed PASS)** |
| 4 | **Compiler Failure** | Rejects invalid C syntax; returns compiler stderr with status `compile_error`. | Intercepted by `UnavailableSandboxBackend`; returns `system_error`. | **BLOCKED (Fail-Closed PASS)** |
| 5 | **Runtime Failure** | Controlled SIGFPE / SIGSEGV terminates container; returns runtime error. | Intercepted by `UnavailableSandboxBackend`; returns `system_error`. | **BLOCKED (Fail-Closed PASS)** |
| 6 | **Timeout / Infinite Loop** | Program loop terminated at 3.0s wall-clock limit with status `time_limit_exceeded`. | Intercepted by `UnavailableSandboxBackend`; returns `system_error`. | **BLOCKED (Fail-Closed PASS)** |
| 7 | **Output Flood Defense** | Infinite stdout clamped to 10,000 characters without memory buffer exhaustion. | Clamping logic verified in `ExecutionService` unit tests. | `CONFIG_VERIFIED` / **BLOCKED Live** |
| 8 | **Memory Limit (OOM)** | Memory allocation exceeding 256 MB terminated by container cgroup memory ceiling. | `--memory 256m --memory-swap 256m` flags verified in argument builder. | `CONFIG_VERIFIED` / **BLOCKED Live** |
| 9 | **PID / Fork Bomb Defense** | Recursive `fork()` processes capped at 32 PIDs; host remains completely unaffected. | `--pids-limit 32` flag verified in container argument builder. | `CONFIG_VERIFIED` / **BLOCKED Live** |
| 10 | **Network Isolation** | Socket creation, DNS resolution, and TCP/HTTP connections blocked. | `--network none` flag verified in container argument builder. | `CONFIG_VERIFIED` / **BLOCKED Live** |
| 11 | **Filesystem Isolation** | Root `/` read-only; attempts to modify `/etc` or `/usr` rejected; tmpfs `/workspace` isolated. | `--read-only` and `--tmpfs /workspace:rw,nosuid,size=64m` flags verified. | `CONFIG_VERIFIED` / **BLOCKED Live** |
| 12 | **Secret Isolation** | Server credentials (`GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) not passed to container. | Verified: Docker arguments pass zero environment variables. | `STATICALLY_VERIFIED` / **BLOCKED Live** |
| 13 | **Capability Restriction** | All Linux kernel capabilities stripped; privilege escalation blocked. | `--cap-drop ALL` and `--security-opt no-new-privileges` flags verified. | `CONFIG_VERIFIED` / **BLOCKED Live** |
| 14 | **Host Process Isolation** | No lingering host processes or shell interpreters after container execution. | Verified: Node.js server does not invoke host shell or child processes. | `TEST_VERIFIED` |
| 15 | **Container Cleanup** | Container automatically destroyed upon termination; zero stale containers. | `--rm` flag verified in container run arguments. | `CONFIG_VERIFIED` / **BLOCKED Live** |
| 16 | **Concurrency Guard** | Global limit (5) and per-user limit (2) throttle excessive simultaneous requests. | Verified in `tests/unit/concurrency-guard.test.ts` (3 unit tests passing). | `TEST_VERIFIED` |

---

## 3. Host Execution Prohibition Audit

A static and dynamic audit confirmed that user-submitted code is **never** executed inside the Node.js application process or host operating system:

1. **Zero Host Execution Primitives**: Code search confirms absence of `eval()`, `new Function()`, or dynamic script execution targeting student code.
2. **Fail-Closed Fallback**: When `DockerSandboxExecutionBackend.isAvailable()` resolves to `false`, `ExecutionService` routes requests to `UnavailableSandboxBackend`.
3. **Structured System Error**: The API returns HTTP 200 with `{ status: "system_error", error: "Code execution sandbox is currently unavailable." }`, preventing silent fallback to host compilers.
