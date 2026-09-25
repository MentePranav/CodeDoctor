# CodeDoctor — Production Deployment Blockers & Resolution Matrix

## 1. Executive Summary & Release Status

CodeDoctor is currently at **Release Candidate 1 (RC1)** readiness.

> **CRITICAL MANDATE**:
> **Public deployment was NOT performed in Phase 19.**
> Phase 19 is strictly an internal live infrastructure verification and security closure phase. No public DNS, production URLs, or live user traffic were enabled.

---

## 2. 13-Point Deployment Blocker Review

| # | Deployment Gate / Domain | Current Status | Blocker Details & Required Resolution |
|---|---|---|---|
| 1 | **Dedicated Supabase Staging** | `BLOCKED / UNCONFIGURED` | Dedicated staging database environment (`TEST_SUPABASE_URL`) is not configured on this host. Provision dedicated staging instance before production release. |
| 2 | **Production Environment Separation** | `CONFIG_VERIFIED` | Production variables documented in `.env.example`. Need dedicated production project strictly segregated from staging/test projects. |
| 3 | **Live Remote RLS Verification** | `NOT VERIFIED (Unconfigured)` | SQL migrations and application repositories verified; live RLS suite (`tests/integration/supabase-rls.integration.test.ts`) must run against staging DB. |
| 4 | **Linux / Docker Sandbox Host** | `BLOCKED (Host Windows)` | Host environment lacks Docker daemon/WSL2. Runner service must be deployed to a hardened Linux container host with Alpine 3.20 + GCC image built. |
| 5 | **Live Sandbox Adversarial Testing** | `BLOCKED / NOT VERIFIED` | 21-point adversarial test checklist (`docs/PHASE_18_INFRASTRUCTURE_SETUP.md`) must be executed against running container on Linux runner. |
| 6 | **Distributed Concurrency & Rate Limiting** | `READY (Single-Instance)` / `PENDING (Multi-Instance)` | In-memory concurrency guard and sliding-window rate limiter are operational for single instance. Multi-instance scaling requires Redis/Upstash backend. |
| 7 | **Production Secret Management** | `CONFIG_VERIFIED` | Production secrets (`SUPABASE_SERVICE_ROLE_KEY`, `AI_API_KEY`) must be injected via secure secret manager (e.g. AWS Secrets Manager / Doppler / Vault). |
| 8 | **Production Observability & Telemetry** | `READY (Basic Console)` / `PENDING (APM)` | Basic structured JSON logging in place. Production deployment requires external APM / error tracking (e.g. Sentry / Datadog / OpenTelemetry). |
| 9 | **Database Backup & Disaster Recovery** | `PENDING (Provider Config)` | Automated daily PostgreSQL backups and Point-In-Time-Recovery (PITR) must be enabled on managed Supabase instance. |
| 10 | **OAuth Production Configuration** | `PENDING (Live Secrets)` | Google / GitHub OAuth client secrets and production redirect URIs (`https://app.codedoctor.io/auth/callback`) must be configured in Supabase Auth. |
| 11 | **Domain & TLS / HTTPS Configuration** | `CONFIG_VERIFIED` | HTTP security headers (`nosniff`, `DENY`, `strict-origin-when-cross-origin`) configured in `next.config.ts`. Production requires valid TLS cert & HSTS. |
| 12 | **Abuse & API Rate Limiting** | `TEST_VERIFIED` (In-Memory) | Rate limiting (60 req/min) enforced in API routes. WAF (e.g. Cloudflare) recommended for DDoS and bot protection in production. |
| 13 | **Final Security & Compliance Review** | `READY FOR REVIEW` | Security Center and test registry in place. Final sign-off required following deployment to staging/production infrastructure. |

---

## 3. Production Release Gate Checklist

Before transitioning CodeDoctor to public production traffic:
1. [ ] Provision dedicated Linux container execution runner with Docker daemon active.
2. [ ] Build and tag container image `codedoctor-sandbox-c:latest` (`UID 10001`, `--network none`, `--read-only`).
3. [ ] Apply declarative migrations `20260920000000_initial_schema.sql` and `20260920000001_topic_prerequisites_and_learning_events.sql` to managed staging and production databases.
4. [ ] Execute live Supabase RLS integration tests (`supabase-rls.integration.test.ts`, `supabase-cross-tenant.integration.test.ts`) against staging instance.
5. [ ] Execute 21-point live Docker adversarial test checklist against Linux runner.
6. [ ] Attach distributed Redis cache if deploying across multiple horizontal instances.
7. [ ] Verify SSL/TLS certificate termination and secure cookie flags (`HttpOnly`, `Secure`, `SameSite=Lax`).
8. [ ] Perform final secret hygiene audit across all deployment pipelines.
