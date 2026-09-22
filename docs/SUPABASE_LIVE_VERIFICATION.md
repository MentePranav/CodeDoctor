# CodeDoctor — Supabase Live Infrastructure Verification

## 1. Scope & Purpose

This document details the live database verification protocol, schema structure, Row Level Security (RLS) policies, cross-tenant isolation boundaries, and current verification status for **CodeDoctor**.

---

## 2. Environment Configuration Requirements

Live verification requires a dedicated development or staging Supabase PostgreSQL project configured via the following environment variables:

- `TEST_SUPABASE_URL`: Fully qualified Supabase project API endpoint.
- `TEST_SUPABASE_ANON_KEY`: Client anonymous key for simulating unprivileged user sessions.
- `TEST_SUPABASE_SERVICE_ROLE_KEY`: Administrative service-role key used strictly for test user provisioning and teardown.

> **Operational Safety Rule**: Production database instances must never be used for automated RLS integration testing. If only a production instance is available, live testing is stopped and marked **`BLOCKED / NOT CONFIGURED`**.

---

## 3. Database Schema & Migration Protocol

The database schema is defined in declarative SQL migration files within `supabase/migrations/`:

1. **`20260920000000_initial_schema.sql`**:
   - `public.profiles`: User profiles linked to `auth.users(id)` with automatic trigger `handle_new_user()`.
   - `public.topics`: Core programming concepts catalog with seeded fundamental topics.
   - `public.submissions`: Student code submissions strictly constrained to `user_id`.
   - `public.diagnoses`: Diagnostic analyses linked to submissions with composite foreign key ownership.
   - `public.hints`: Progressive hints linked to diagnoses and submissions.
   - `public.user_topic_mastery`: Student mastery records with validation constraints.
2. **`20260920000001_topic_prerequisites_and_learning_events.sql`**:
   - `public.topic_prerequisites`: Directed Acyclic Graph (DAG) for curriculum prerequisite mappings.
   - `public.learning_events`: Immutable append-only telemetry stream of student learning attempts.

---

## 4. Row Level Security (RLS) Policy Specifications

| Table | Operation | Policy Rule | Enforced Boundary |
|---|---|---|---|
| `public.profiles` | `SELECT` | `auth.uid() IS NOT NULL` | Authenticated users can view profiles. |
| `public.profiles` | `UPDATE` | `auth.uid() = id` | Users can update only their own profile. |
| `public.submissions` | `SELECT` / `INSERT` / `UPDATE` / `DELETE` | `auth.uid() = user_id` | Strict tenant boundary; zero cross-user visibility. |
| `public.diagnoses` | `SELECT` / `INSERT` / `UPDATE` | `auth.uid() = user_id` | Composite ownership: caller must own associated submission. |
| `public.hints` | `SELECT` / `INSERT` | `auth.uid() = user_id` | Caller must own associated diagnosis and submission. |
| `public.user_topic_mastery` | `SELECT` / `INSERT` / `UPDATE` | `auth.uid() = user_id` | Student mastery records private to authenticated owner. |
| `public.learning_events` | `SELECT` / `INSERT` | `auth.uid() = user_id` | Append-only event log scoped strictly to user. |
| `public.topics` | `SELECT` | `true` | Public read access for curriculum concepts. |

---

## 5. Automated Integration Test Harness

The project includes an end-to-end integration test harness in `tests/integration/`:

- **`test-supabase-env.ts`**: Safely detects presence of dedicated test environment variables, rejects placeholder credentials, and provides isolated client factories (`createAuthenticatedTestClient`, `createTestAnonymousClient`, `deleteTestUser`).
- **`supabase-rls.integration.test.ts`** (15 tests):
  - Creates User A and User B in real Supabase Auth.
  - Verifies User A can read/write their own records.
  - Verifies User A cannot read, modify, or delete User B's submissions, diagnoses, hints, or mastery.
  - Verifies anonymous requests are denied access to private tenant tables.
  - Verifies database constraints (composite FK ownership, duplicate hint level rejection).
- **`supabase-cross-tenant.integration.test.ts`** (5 tests):
  - Tests adversarial IDOR payload injection against real RLS endpoints.

---

## 6. Current Verification Status

| Verification Scope | Status | Details |
|---|---|---|
| **SQL Schema & Migrations** | `CONFIG_VERIFIED` | Declarative migrations verified in repository with composite FKs and RLS enabled. |
| **Application Layer Isolation** | `TEST_VERIFIED` | Verified across unit, API, and E2E in-memory test suites (72 test files passing). |
| **Live Remote Supabase RLS** | `NOT VERIFIED (Unconfigured)` | Dedicated remote test database (`TEST_SUPABASE_URL`) is not configured in this environment. Tests are safely skipped without failing. |
