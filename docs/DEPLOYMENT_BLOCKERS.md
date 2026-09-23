# CodeDoctor — Production Deployment Blockers & Resolution Roadmap

## 1. Scope & Release Candidate Status

CodeDoctor application architecture, APIs, data isolation policies, and frontend interfaces are fully developed and tested at **Release Candidate 1 (RC1)** readiness.

> **CRITICAL NOTICE**:
> **Public deployment was NOT performed in Phase 17.**
> Phase 17 is strictly an internal infrastructure verification and security closure phase. No public DNS, cloud hostings, or production deployments were created.

---

## 2. Infrastructure Blockers Matrix

| Category | Blocker Description | Impact | Resolution Requirements |
|---|---|---|---|
| **Execution Sandbox** | Absence of Docker/Linux container runtime on host. | Live C code compilation and execution is blocked (`UnavailableSandboxBackend` active). | Deploy execution service to a hardened Linux host with Docker daemon active and Alpine 3.20 + GCC image built. |
| **Database & RLS** | Absence of dedicated live Supabase PostgreSQL staging instance. | Live remote RLS policies unexercised against cloud database. | Provision dedicated Supabase project; apply migrations; execute `tests/integration/supabase-rls.integration.test.ts`. |
| **Distributed State** | In-memory concurrency guards and sliding-window rate limiters. | Safe for single-instance; limits not shared across horizontal multi-instance instances. | Attach Redis/Upstash instance for distributed rate limiting if scaling beyond a single Node.js instance. |
| **OAuth Providers** | Third-party OAuth (Google, GitHub) unconfigured with live secrets. | Live social login redirects unexercised against live provider servers. | Configure OAuth client credentials in Supabase Dashboard and verify production callback URLs. |

---

## 3. Production Deployment Gate Checklist

Before initiating any public deployment:
1. [ ] Provision managed Linux runner with Docker daemon enabled.
2. [ ] Build and tag container image `codedoctor-sandbox-c:latest` with non-root UID 10001.
3. [ ] Apply SQL migrations to managed PostgreSQL database.
4. [ ] Run automated RLS suite against dedicated staging environment.
5. [ ] Configure production environment secrets via secure secret manager (do not commit to git).
6. [ ] Enforce HTTPS / TLS with secure cookie flags (`HttpOnly`, `Secure`, `SameSite=Lax`).
