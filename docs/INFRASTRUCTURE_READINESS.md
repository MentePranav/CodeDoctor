# CodeDoctor — Infrastructure Readiness Specification

## 1. Executive Summary

This document details the production infrastructure architecture, deployment prerequisites, verified controls, and environment boundaries for **CodeDoctor**. It specifies how CodeDoctor isolates untrusted user-submitted code, enforces multi-tenant database isolation, secures server-to-server AI communication, and handles fail-closed degraded modes.

---

## 2. Infrastructure Components & Verification Matrix

| Subsystem / Component | Technology / Runtime | Verification Level | Operational Status | Security Architecture & Controls |
|---|---|---|---|---|
| **Web & Application Server** | Next.js 15 (App Router, Node.js) | `TEST_VERIFIED` / `CONFIG_VERIFIED` | **READY** | Server-side rendering, strict API boundaries, HTTP security headers (`nosniff`, `DENY`, `strict-origin-when-cross-origin`). |
| **Authentication & Identity** | Supabase Auth (GoTrue) | `TEST_VERIFIED` / `CONFIG_VERIFIED` | **READY** | Server-derived authenticated sessions, HttpOnly cookie transport, client-spoofing rejection. |
| **Database & Multi-Tenancy** | PostgreSQL with Row Level Security | `TEST_VERIFIED` / `CONFIG_VERIFIED` | **READY WITH LIMITATIONS** | Schema, foreign keys, triggers, and RLS policies defined and verified locally; dedicated remote live DB unconfigured. |
| **Code Execution Sandbox** | Ephemeral Docker Container (Alpine 3.20 + GCC) | `CONFIG_VERIFIED` / `TEST_VERIFIED` | **READY WITH LIMITATIONS (BLOCKED on Host)** | Unprivileged non-root user (10001:10001), `--read-only` root, `--network none`, `--cap-drop ALL`, `no-new-privileges`, 256MB RAM, 1.0 CPU, 32 PIDs. Host runtime blocked in Windows dev environment. |
| **Execution Boundary Controller** | `ExecutionService` + `IExecutionBackend` | `TEST_VERIFIED` | **READY** | Strict fail-closed routing (`UnavailableSandboxBackend`) halts execution without falling back to native host processes. |
| **AI Pedagogical Boundary** | Gemini 2.5 Flash / Provider Abstraction | `STATICALLY_VERIFIED` / `TEST_VERIFIED` | **READY WITH LIMITATIONS** | Structured prompt fences, runtime Zod quarantine, zero direct database or execution privileges. Prompt injection mitigated, not proven eliminated. |
| **API & Gateway Layer** | Next.js Route Handlers + Zod | `TEST_VERIFIED` | **READY** | Server-side identity extraction, request size limits (64KB source, 32KB stdin), sanitized error envelopes. |
| **Secrets & Keys Isolation** | Environment Variables | `STATICALLY_VERIFIED` | **READY** | Server-side secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`) isolated; zero `NEXT_PUBLIC_*` leakage. |

---

## 3. Environment Boundaries & Invariants

### 3.1 Host Isolation Invariant
- **Rule**: Arbitrary user-submitted C code must **never** execute inside the application process or on the host operating system.
- **Fail-Closed Strategy**: When the Docker daemon is absent (e.g. in the current Windows development environment), `UnavailableSandboxBackend` safely intercepts execution requests and returns a structured `system_error` without spawning host processes (`eval`, `new Function`, `child_process.exec`, `sh`, `cmd.exe`, `powershell.exe`).

### 3.2 Tenant Isolation Invariant
- **Rule**: A user can strictly read and modify only their own submissions, diagnoses, hints, learning events, and mastery records.
- **Enforcement Layers**:
  1. *Application Service Layer*: `AuthorizationPolicy.assertResourceOwnership()` asserts caller ID matches resource owner.
  2. *Repository Layer*: All queries filter by `user_id = authContext.userId`.
  3. *Database Layer*: PostgreSQL RLS policies restrict table operations to `auth.uid() = user_id`.

### 3.3 AI Trust Boundary Invariant
- **Rule**: AI outputs are strictly treated as **untrusted data** and cannot execute actions or bypass authorization.
- **Enforcement**: All raw AI responses are intercepted and strictly parsed by Zod runtime schemas (`aiDiagnosisResponseSchema`, `aiHintResponseSchema`, `aiCodeHealthResponseSchema`, `aiTeachResponseSchema`) before being stored or presented to users.

---

## 4. Operational Requirements for Live Deployment

To transition from RC1 staging readiness to live public execution:
1. **Container Infrastructure**: Deploy execution backend onto a hardened Linux host with an active Docker daemon or dedicated execution runner service with resource cgroups enabled.
2. **Dedicated Cloud Database**: Provision a managed Supabase PostgreSQL instance, apply database migration scripts (`supabase/migrations/`), and run live RLS verification suites (`tests/integration/supabase-rls.integration.test.ts`).
3. **Distributed Rate Limiting**: Configure Redis/Upstash backend for sliding-window IP and user rate limiting in high-concurrency environments.
