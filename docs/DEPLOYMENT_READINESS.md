# CodeDoctor — Deployment Readiness Assessment

## 1. Current Deployment Status

CodeDoctor is currently at **Release Candidate 1 (RC1)** readiness for staging deployment.

> **CRITICAL NOTICE**:
> **Public deployment was NOT performed in Phase 16.**
> Phase 16 is strictly an internal infrastructure validation and deployment-readiness audit. No public endpoints, cloud deployments, or live user traffic were enabled.

---

## 2. Infrastructure & Service Readiness

| Subsystem | Readiness | Pre-Deployment Checklist |
|---|---|---|
| **Next.js Web Application** | **READY** | Production build compiles cleanly (`npm run build`). 15 static/dynamic routes and middleware verified. HTTP security headers configured. |
| **API Boundary & Routing** | **READY** | All 15 API routes enforce server-side session authentication, Zod input validation, sanitized error envelopes, and output bounds. |
| **Client Bundle Hygiene** | **READY** | Verified that zero server-only secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`) are present in client JavaScript bundles. |
| **PostgreSQL / Supabase** | **READY WITH LIMITATIONS** | Schema migrations, composite foreign keys, and RLS policies are version-controlled in `supabase/migrations/`. Dedicated remote live testing environment is unconfigured. |
| **Code Execution Sandbox** | **READY WITH LIMITATIONS** | Hardened container architecture and fail-closed degradation logic verified. Live Docker container execution is blocked on Windows host until deployed to a Linux container host. |
| **AI Pedagogical Layer** | **READY WITH LIMITATIONS** | Structured prompt boundaries, Zod output quarantine, and zero direct DB/execution access verified. Prompt injection defenses are implemented but not proven eliminated. |

---

## 3. Environment Secrets & Configuration

The deployment environment must provide the following variables (documented in `.env.example` without values):

- `NODE_ENV`: Set to `"production"`.
- `NEXT_PUBLIC_SUPABASE_URL`: Public URL of the Supabase project.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Public anonymous key for client session establishment.
- `SUPABASE_SERVICE_ROLE_KEY`: Server-only administrative key (strictly confidential).
- `AI_API_KEY`: Server-only Google Gemini API key (strictly confidential).
- `AI_MODEL_NAME`: Defaulting to `"gemini-2.5-flash"`.

---

## 4. Production Release Gates & Prerequisites

Before initiating public production traffic:
1. **Linux Container Host**: Provision a secure Linux runner host with Docker daemon active and non-root sandbox image (`codedoctor-sandbox-c:latest`) pre-pulled.
2. **Managed Supabase Database**: Apply migrations `20260920000000_initial_schema.sql` and `20260920000001_topic_prerequisites_and_learning_events.sql` to the production database and verify RLS activation.
3. **SSL / TLS Termination**: Enforce HTTPS on all domain endpoints and verify secure cookie flags (`HttpOnly`, `Secure`, `SameSite=Lax/Strict`).
4. **Distributed Cache & Rate Limiter**: Attach Redis/Upstash instance for distributed rate limiting across serverless instances.
