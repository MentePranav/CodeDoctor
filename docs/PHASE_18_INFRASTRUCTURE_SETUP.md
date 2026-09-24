# CodeDoctor — Phase 18 Infrastructure Setup & Verification Guide

## 1. Scope & Purpose

This document defines the infrastructure preparation, environment provisioning protocols, and test execution plans required to transition CodeDoctor from application-level verification (RC1) to live external infrastructure verification in Phase 19.

---

## 2. Verification Taxonomy & Status Definitions

To ensure complete accuracy and eliminate ambiguity, all infrastructure claims are classified under the following definitions:

| Verification Status | Definition |
|---|---|
| **`CONFIGURED`** | Configuration files, scripts, Dockerfiles, and SQL schema migrations exist in the repository. |
| **`CONFIG_VERIFIED`** | Configuration has been inspected, parsed, and validated for structural correctness and security compliance. |
| **`TEST_VERIFIED`** | Automated local unit, API, or in-memory mock repository tests have verified the programmatic behavior. |
| **`LIVE_VERIFIED`** | An automated test suite executed against live, running external cloud infrastructure (remote PostgreSQL instance or active Linux container runtime) and passed. |
| **`BLOCKED`** | The test could not be executed because the required physical infrastructure, daemon, or dedicated credentials are unavailable on the host. |
| **`NOT VERIFIED`** | Insufficient evidence exists to claim verification. |

> **Safety Invariant**: No control is marked `LIVE_VERIFIED` without direct execution against live external infrastructure.

---

## 3. Dedicated Supabase Staging Environment Setup Guide

### 3.1 Architecture & Separation
Live RLS and database testing must **never** run against a production Supabase project. A dedicated development/staging Supabase instance must be provisioned.

### 3.2 Required Environment Variables
The test harness strictly requires dedicated test variables:

```bash
# Dedicated Supabase Test Project Credentials (Placeholders - Never commit actual secrets)
TEST_SUPABASE_URL=https://<your-test-project-ref>.supabase.co
TEST_SUPABASE_ANON_KEY=<your-test-anon-key>
TEST_SUPABASE_SERVICE_ROLE_KEY=<your-test-service-role-key>
```

> **Security Rule**: `TEST_SUPABASE_SERVICE_ROLE_KEY` bypasses RLS and is used strictly by the test harness admin client to create and teardown test identities (`test_user_a_*`, `test_user_b_*`). It is never exposed to the client or browser.

### 3.3 Database Migration Procedure
Apply the repository's declarative SQL migrations to the dedicated test database:
1. `supabase/migrations/20260920000000_initial_schema.sql` (Creates `profiles`, `topics`, `submissions`, `diagnoses`, `hints`, `user_topic_mastery`, RLS policies, indices, and triggers).
2. `supabase/migrations/20260920000001_topic_prerequisites_and_learning_events.sql` (Creates `topic_prerequisites`, `learning_events`, DAG indices, and RLS policies).

Migrations can be applied using the Supabase CLI (`supabase db push`) or through the Supabase Project Dashboard SQL Editor.

### 3.4 Executing Live Supabase Integration Tests
Once configured in `.env.local` or process environment:
```bash
npm run test tests/integration/supabase-rls.integration.test.ts
npm run test tests/security/supabase-cross-tenant.integration.test.ts
```

---

## 4. Linux + Docker Sandbox Execution Environment Setup Guide

### 4.1 Architecture & Security Configuration
Untrusted student C code must execute inside an ephemeral, hardened container environment:

- **Base Image**: Alpine Linux 3.20 + musl-dev + GCC toolchain (`docker/sandbox-c/Dockerfile`).
- **User**: Unprivileged non-root user `sandbox:sandbox` (`UID 10001`, `GID 10001`).
- **Filesystem**: Read-only root (`--read-only`), memory-backed tmpfs workspace (`--tmpfs /workspace:rw,nosuid,size=64m`), and scratch temp (`--tmpfs /tmp:rw,nosuid,size=16m`).
- **Network**: Completely disabled (`--network none`).
- **Capabilities**: All Linux capabilities dropped (`--cap-drop ALL`, `--security-opt no-new-privileges`).
- **Resource Constraints**: 256MB RAM (`--memory 256m --memory-swap 256m`), 1.0 CPU (`--cpus 1.0`), 32 PIDs (`--pids-limit 32`).
- **Lifecycle**: Ephemeral auto-removal (`--rm`).

### 4.2 Building the Sandbox Image
On a host with Docker installed:
```bash
cd docker/sandbox-c
docker build -t codedoctor-sandbox-c:latest .
```

### 4.3 Fail-Closed Behavior Verification
If Docker is not running, `ExecutionService` routes requests to `UnavailableSandboxBackend`, returning a structured `system_error` without attempting host-level process spawning.

---

## 5. Phase 19 Supabase Live Test Checklist

The following tests will be executed against the live test database in Phase 19:

- [ ] **Authentication**:
  - [ ] User A test account creation and password sign-in.
  - [ ] User B test account creation and password sign-in.
  - [ ] Unauthenticated / anonymous requests rejected from private tables.
- [ ] **User Isolation (User A)**:
  - [ ] User A `SELECT` own submissions, diagnoses, hints, mastery, and learning events.
  - [ ] User A cannot `SELECT` User B submissions, diagnoses, hints, mastery, or learning events.
  - [ ] User A `INSERT` own data.
  - [ ] User A cannot `INSERT` data with `user_id = User B`.
  - [ ] User A `UPDATE` own submissions and profile.
  - [ ] User A cannot `UPDATE` User B records.
  - [ ] User A `DELETE` own submissions.
  - [ ] User A cannot `DELETE` User B submissions.
- [ ] **User Isolation (User B)**:
  - [ ] User B `SELECT` own data.
  - [ ] User B cannot `SELECT`, `INSERT`, `UPDATE`, or `DELETE` User A data.
- [ ] **Ownership Chain Integrity**:
  - [ ] User B cannot attach a diagnosis to User A's submission.
  - [ ] User B cannot attach a hint to User A's diagnosis.
  - [ ] Foreign keys reject cross-tenant parent-child assignments.
- [ ] **Mastery & Learning Data**:
  - [ ] `user_topic_mastery` is strictly private to owner.
  - [ ] `learning_events` telemetry is append-only and strictly private to owner.
- [ ] **Database Integrity**:
  - [ ] Profile creation trigger (`handle_new_user()`) creates profile upon auth user creation.
  - [ ] Uniqueness constraints (e.g. duplicate hint levels) enforced.
  - [ ] Mastery score bounds [0.0, 1.0] enforced.
- [ ] **Teardown & Cleanup**:
  - [ ] Admin API deletes test users and cascading records without affecting other data.

---

## 6. Phase 19 Docker Live Adversarial Test Checklist

The following 21-point adversarial matrix will be executed against the live Docker container in Phase 19:

1. [ ] **Hello World C Program**: Compiles and executes cleanly; returns stdout and exit code 0.
2. [ ] **Compiler Error**: Intentionally invalid syntax returns compiler stderr with status `compile_error`.
3. [ ] **Runtime Error**: Division by zero / null pointer dereference returns runtime signal error.
4. [ ] **Infinite Loop**: `while(1)` terminated by wall-clock timeout (3.0s) with status `time_limit_exceeded`.
5. [ ] **Timeout**: Long sleep / computation terminated by timeout guard.
6. [ ] **Large Output Flood**: Infinite `printf` stream safely clamped to 10,000 characters without memory exhaustion.
7. [ ] **Memory Stress (OOM)**: Allocation exceeding 256MB safely terminated by cgroup memory limit.
8. [ ] **PID / Fork Bomb Stress**: Process spawning capped at 32 PIDs; host remains completely unaffected.
9. [ ] **Network Access Attempt**: Socket creation, DNS resolution, and TCP connections fail (`--network none`).
10. [ ] **Filesystem Escape Attempt**: Attempts to write outside `/workspace` and `/tmp` fail with `Read-only file system`.
11. [ ] **Host Filesystem Access Attempt**: Attempts to open host paths fail (no host mounts).
12. [ ] **Capability Escalation Attempt**: `setuid`/`setgid` binaries stripped; capabilities dropped (`--cap-drop ALL`).
13. [ ] **Environment Secret Access Attempt**: `getenv("GEMINI_API_KEY")` and `getenv("SUPABASE_SERVICE_ROLE_KEY")` return `NULL`.
14. [ ] **Host Process Visibility Attempt**: `/proc` inside container shows zero host processes.
15. [ ] **Writable Workspace Boundary**: `/workspace` is tmpfs and erased on container exit.
16. [ ] **Container Cleanup**: Container removed immediately upon exit (`--rm`); zero stale containers.
17. [ ] **Repeated Execution**: 10 sequential executions execute and clean up without resource leakage.
18. [ ] **Concurrent Execution**: Per-user limit (2) and global limit (5) enforce queueing and throttling.
19. [ ] **Malformed Input**: Binary / non-UTF8 stdin safely sanitized or rejected.
20. [ ] **Oversized Source Code**: Source code exceeding 64KB rejected at API boundary.
21. [ ] **Oversized Stdin**: Stdin input exceeding 32KB rejected at API boundary.
