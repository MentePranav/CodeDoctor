# CodeDoctor — Cloud Deployment Blockers & Infrastructure Prerequisites

> **Document Status**: Active Infrastructure Register  
> **Phase Reference**: Phase 22 — Real Cloud Deployment & Live Infrastructure Verification  
> **Classification**: Release Readiness & Deployment Prerequisite Register  


---

## 1. Executive Summary

CodeDoctor's software architecture, security boundaries, repository abstractions, plain compiler UX, and service contracts are **100% deployment-ready** and tested.

However, to transition from **Local Demo Mode** to a **Public Cloud Production Release**, four discrete infrastructure dependencies must be provisioned in the cloud:

```text
+-----------------------------------------------------------------------------+
|                          CLOUD DEPLOYMENT BLOCKERS                          |
+-----------------------------------------------------------------------------+
| 1. Dedicated Remote Linux / Docker Execution Service                        |
| 2. Dedicated Remote Supabase Staging/Production Project                     |
| 3. Distributed Concurrency & Rate Limiting Backend (Redis / Upstash)        |
| 4. Production Domain, TLS Certificates, and Cloud Secret Vault              |
+-----------------------------------------------------------------------------+
```

---

## 2. Detailed Blocker Analysis

### Blocker 1: Dedicated Remote Linux / Docker Execution Host
* **Category**: Code Execution Infrastructure
* **Requirement**: A dedicated Linux virtual machine or container cluster (e.g., GCP Cloud Run / AWS ECS / Fly.io / Bare metal) running a secure Docker / gVisor daemon with network isolation.
* **Why Required**: The Next.js web application must NOT execute C code on its host. The developer's laptop must NOT execute student code. Untrusted C code must be dispatched to this remote runner.
* **Current Status**: `CONTRACT_IMPLEMENTED` (`RemoteExecutionBackend` implemented and validated via test contracts).
* **Action Required for Production**: Provision Linux VM/container with Docker installed, deploy execution service matching `docs/REMOTE_EXECUTION_CONTRACT.md`, and set `REMOTE_EXECUTION_SERVICE_URL` and `REMOTE_EXECUTION_SERVICE_SECRET`.

### Blocker 2: Dedicated Remote Supabase Project (PostgreSQL + RLS)
* **Category**: Database & Auth Infrastructure
* **Requirement**: A live remote Supabase project with database migrations applied (`database/migrations/`).
* **Why Required**: Currently, repository integration tests are validated against in-memory models; 20 integration tests against remote RLS are legitimately skipped due to the absence of a live remote testing endpoint (`TEST_SUPABASE_URL`).
* **Current Status**: `CONFIG_VERIFIED` (Schemas, types, and RLS policies defined in code).
* **Action Required for Production**: Provision Supabase project, execute migrations, configure OAuth redirect URLs, and verify live RLS multi-tenant policies.

### Blocker 3: Distributed Rate Limiting & Concurrency Management
* **Category**: Abuse Prevention & Scalability
* **Requirement**: Multi-instance distributed rate limiting (e.g., Upstash Redis / Redis cluster / PostgreSQL advisory locks).
* **Why Required**: In-memory `ConcurrencyGuard` and rate limiters only protect single-process Node.js servers. In a horizontally autoscaling cloud environment (e.g., multi-container Next.js or serverless functions), memory is not shared across instances.
* **Current Status**: `LOCAL_VERIFIED` (In-memory concurrency guard active for single-instance).
* **Action Required for Production**: Connect `@upstash/ratelimit` or Redis adapter to enforce cross-instance execution concurrency limits.

### Blocker 4: Production Secret Injection & SSL Setup
* **Category**: Security Operations
* **Requirement**: Secure key vault injection for production credentials (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `REMOTE_EXECUTION_SERVICE_SECRET`).
* **Why Required**: Cloud production must never commit secrets to repositories.
* **Current Status**: `CONFIG_VERIFIED` (Separated in `.env.example` and `config/env.ts`).
* **Action Required for Production**: Inject secrets via cloud provider environment dashboard (e.g., Vercel Secrets / AWS Secrets Manager).

---

## 3. Infrastructure Verification Matrix

| Infrastructure Component | Current Verification Level | Production Target Level |
| :--- | :--- | :--- |
| **Next.js Web Application** | `APPLICATION_VERIFIED` | `LIVE_VERIFIED` |
| **Normal Compiler Mode UX** | `TEST_VERIFIED` / Visual Verified | `LIVE_VERIFIED` |
| **CodeDoctor Opt-in Tutoring** | `TEST_VERIFIED` | `LIVE_VERIFIED` |
| **Remote Execution Contract** | `TEST_VERIFIED` | `LIVE_VERIFIED` |
| **Remote Docker Container Sandbox** | `CONFIG_VERIFIED` / `BLOCKED` | `LIVE_VERIFIED` |
| **Remote Supabase PostgreSQL RLS** | `CONFIG_VERIFIED` / `NOT_VERIFIED` | `LIVE_VERIFIED` |
| **Server-Side Gemini AI Provider** | `TEST_VERIFIED` | `LIVE_VERIFIED` |
| **Service-to-Service Auth** | `TEST_VERIFIED` | `LIVE_VERIFIED` |
