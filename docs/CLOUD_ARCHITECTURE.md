# CodeDoctor — Cloud Deployment Architecture & Remote Execution Model

> **Document Status**: Active Architecture Specification  
> **Phase Reference**: Phase 22 — Real Cloud Deployment & Live Infrastructure Verification  
> **Classification**: Technical Architecture & Security Baseline  


---

## 1. Executive Architecture Summary

CodeDoctor is designed as a **four-tier distributed cloud application** where untrusted student code execution, state persistence, AI inference, and web application serving are physically and logically segregated.

### Core Architectural Principle
> **The user's laptop is NOT part of the production runtime architecture.**  
> CodeDoctor web applications run on remote managed cloud compute; user data resides in Supabase PostgreSQL; AI services are invoked server-side; and untrusted student C code compiles and runs strictly inside isolated Linux container sandboxes on dedicated remote worker nodes.

```text
                         INTERNET
                            |
                            v
                    +----------------+
                    |  User Browser  |
                    +-------+--------+
                            |
                            | HTTPS / Cookie Auth
                            v
                 +-----------------------+
                 | Cloud Next.js App     |
                 | (Web & Server APIs)   |
                 |                       |
                 | - Normal Compiler IDE |
                 | - CodeDoctor Opt-in   |
                 | - Socratic Prompts    |
                 | - Authorization & RLS |
                 +----+------------+-----+
                      |            |
         Session Auth |            | HTTPS / API Key
         + PostgreSQL |            | (Server-only)
                      v            v
              +-----------+   +-----------+
              | Supabase  |   | Gemini    |
              | Auth + DB |   | AI API    |
              +-----------+   +-----------+
                      |
                      | Authenticated Server-to-Server
                      | (Bearer Token / HTTPS)
                      v
             +--------------------+
             | Remote Execution   |
             | Linux Service      |
             +---------+----------+
                       |
                       | Isolated Container Boundary
                       | (Non-root, read-only, no net)
                       v
                 +-----------+
                 |  Docker   |
                 |  Sandbox  |
                 +-----+-----+
                       |
                       v
                  GCC / Clang
                  C Runtime
```

---

## 2. Architecture Status Matrix

| Subsystem | CURRENT Architecture (Phase 20B/21) | TARGET Cloud Architecture | Status / Gap |
| :--- | :--- | :--- | :--- |
| **Web Application** | Next.js 15 (App Router, Server Components & Route Handlers) on local Node runtime | Managed Cloud Hosting (e.g., Vercel / Cloud Run / Containerized Node) | **DEPLOYMENT_READY** |
| **Compiler Entry** | Plain online C compiler on `/` (`initialMode="compiler"`); CodeDoctor opt-in | Plain online C compiler on `/`; CodeDoctor opt-in on `/doctor` | **IMPLEMENTED** |
| **Authentication** | Supabase SSR cookie auth (`@supabase/ssr`); Mock session fallback in Demo Mode | Remote Supabase Auth (Email, Google OAuth, Phone) | **CONFIG_VERIFIED** (Live Remote Auth Blocked on remote project provisioning) |
| **Database & RLS** | PostgreSQL schemas & RLS policies defined; in-memory demo repo fallback in Demo Mode | Remote Supabase PostgreSQL with enforced RLS policies | **CONFIG_VERIFIED** (Live RLS Blocked on staging DB) |
| **AI Orchestration** | Server-side Gemini provider (`gemini-2.5-flash`) with strict Zod parsing; Mock provider fallback | Server-side Gemini API with secrets stored in cloud key vault | **CONFIG_VERIFIED** / **TEST_VERIFIED** |
| **Code Execution** | `RemoteExecutionBackend` (server-to-server HTTPS) + `DemoExecutionBackend` (simulated demo) | Dedicated Linux execution service hosting hardened Docker sandbox daemon | **CONTRACT_IMPLEMENTED** (Remote cluster deployment pending) |

---

## 3. Tier-by-Tier Architectural Breakdown

### Tier 1: User Browser (Client)
* **Responsibilities**:
  * Renders the distraction-free plain online compiler interface.
  * Supports syntax editing, standard input typing, and execution console inspection.
  * Manages opt-in toggle to activate CodeDoctor pedagogical modes (Socratic diagnosis, hints, health report, teach).
* **Security Boundaries**:
  * Receives **zero secrets** (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `REMOTE_EXECUTION_SERVICE_SECRET` are never exposed).
  * Has **zero direct access** to the remote execution service or AI providers.
  * Communicates strictly with the Next.js application tier via standard authenticated HTTPS endpoints (`/api/execution/run`, `/api/diagnosis`, etc.).

### Tier 2: Cloud Web Application (Next.js App Router)
* **Responsibilities**:
  * Enforces user authentication via Supabase JWT session cookies (`getAuthenticatedContext`).
  * Enforces input bounds: source code ≤ 64 KB, stdin ≤ 32 KB.
  * Enforces user authorization policies (`assertAuthenticated`, `enforceCreationOwner`).
  * Coordinates AI prompts with anti-injection framing and schema validation.
  * Acts as the single authenticated gateway to the remote execution tier.
* **Security Invariants**:
  * **No Native Execution**: Next.js NEVER compiles or runs C code on its host via `child_process`, `exec`, `spawn`, `eval`, or native compilers.
  * **Fail-Closed**: If the remote execution service is unavailable, responds with structured `system_error` without fallback to local execution.

### Tier 3: Supabase Authentication & PostgreSQL Database
* **Responsibilities**:
  * User identity provider (Supabase Auth).
  * Persistent storage for submissions, diagnoses, progressive hints, knowledge model mastery records, and learning events.
  * Enforces table-level Row Level Security (RLS) restricting query access strictly to `auth.uid() = user_id`.

### Tier 4: Remote Execution Service & Docker Sandbox
* **Responsibilities**:
  * Dedicated Linux host service receiving authenticated execution requests from Tier 2.
  * Spawns ephemeral, hardened container sandboxes for each compilation and execution run.
  * Enforces container isolation:
    * Non-root UID (`10001:10001`)
    * Read-only filesystem with ephemeral memory-backed `tmpfs`
    * Network disabled (`--network none`)
    * All Linux capabilities dropped (`--cap-drop ALL`)
    * `no-new-privileges` flag enabled
    * Hard CPU (1.0 core), memory (64MB–256MB), process limits (32 PIDs), and timeout (5000ms).
  * Collects stdout, stderr, exit code, and execution metrics and returns structured JSON to Tier 2.

---

## 4. Environment Variables & Secret Isolation

```text
+-----------------------------------------------------------------------------+
| Browser Client Bundle (Public)                                              |
| - NEXT_PUBLIC_APP_NAME                                                      |
| - NEXT_PUBLIC_SUPABASE_URL                                                  |
| - NEXT_PUBLIC_SUPABASE_ANON_KEY                                             |
| - NEXT_PUBLIC_CODEDOCTOR_DEMO_MODE (Dev only)                                |
+-----------------------------------------------------------------------------+
                                     || STRICT BOUNDARY
+-----------------------------------------------------------------------------+
| Next.js Server Environment (Private Secrets)                                |
| - SUPABASE_SERVICE_ROLE_KEY                                                 |
| - DATABASE_URL                                                              |
| - GEMINI_API_KEY / AI_API_KEY                                               |
| - REMOTE_EXECUTION_SERVICE_URL                                              |
| - REMOTE_EXECUTION_SERVICE_SECRET                                           |
| - RATE_LIMIT_MAX_REQUESTS_PER_MINUTE                                        |
+-----------------------------------------------------------------------------+
```

---

## 5. Development Demo Mode vs Cloud Production Mode

| Capability | Local Demo Mode (`CODEDOCTOR_DEMO_MODE=true`) | Cloud Production Mode (`NODE_ENV=production`) |
| :--- | :--- | :--- |
| **Execution** | Deterministic simulated C scenarios (Safe in-memory) | Hardened remote Linux Docker sandbox |
| **AI Diagnosis** | Deterministic pedagogical mock responses | Live Google Gemini 2.5 Flash API |
| **Database** | In-memory repository implementations | Remote Supabase PostgreSQL with RLS |
| **Security Status** | Statically verified, simulation labeled clearly | End-to-end verified across live services |
| **Local Dependencies** | 0 external services required (runs offline) | Remote cloud infrastructure |
