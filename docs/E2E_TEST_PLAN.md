# CodeDoctor — End-to-End Test Plan & User Journey Specification

## Overview
This document specifies the end-to-end user journeys and application-level verification contracts for the **CodeDoctor** AI debugging and programming-learning platform. It defines expected behaviors, integration contracts, failure boundaries, and security invariants across all 16 core subsystems.

> **Verification Scope Note**: The automated E2E test suites in `tests/e2e/` perform in-process, end-to-end application and API integration testing. They verify server session derivation, request/response validation, sequential progression guards, error sanitization, tenant isolation logic, and fail-closed sandbox routing. They do **not** claim live execution inside real external Docker container runtimes or remote Supabase PostgreSQL databases when those environments are not active.

---

## Journey Chapters

### 1. Authentication
- **Unauthenticated Access**: Direct navigation to protected routes (`/dashboard`, `/history`, `/progress`, `/topics`, `/settings`, `/security`) requires authentication without leaking sensitive user telemetry or database records.
- **Authenticated Identity**: Session context is securely derived on the server from session cookies / Supabase Auth context. Client-supplied `userId` values in API request payloads are strictly ignored or validated against the server-verified session identity.
- **Session Teardown**: Logout requests to `/auth/logout` or `/api/auth/logout` immediately invalidate cookies and clear client session state.

---

### 2. Online IDE Shell
- **Environment & Editor**: Full-featured C editor interface with syntax highlighting, line numbers, customizable font sizes, and standard stdin/stdout terminal buffers.
- **Header & Navigation**: Seamless navigation between IDE (`/doctor`), Dashboard (`/dashboard`), Progress (`/progress`), Topics (`/topics`), History (`/history`), Security (`/security`), and Settings (`/settings`).
- **Input Constraints**: Respects client and server limits (max source code length: 64 KB; max stdin: 32 KB; max execution timeout: 5.0 seconds).

---

### 3. Normal Compiler Mode (CodeDoctor Toggle = OFF)
- **Default State**: CodeDoctor assistance is explicitly **OFF** by default upon loading the IDE.
- **Behavior**: Acts strictly as a distraction-free C compiler and execution console.
- **Execution Flow**: User submits code $\rightarrow$ payload sent to `/api/execution/run` $\rightarrow$ execution service routes to sandbox backend $\rightarrow$ raw stdout/stderr and exit code returned to terminal.
- **Isolation Invariant**: Zero automated AI diagnosis calls, hints, or popups occur in this mode.
- **Fail-Closed Guarantee**: When Docker daemon is offline, execution halts safely with `system_error` without falling back to native host OS compilation.

---

### 4. CodeDoctor Mode (CodeDoctor Toggle = ON)
- **Activation**: User toggles the CodeDoctor switch ON to request Socratic learning assistance.
- **Assistance Controls**: Activates the AI side-panel with interactive action buttons: "Diagnose Error", "Request Hint", "Code Health Report", and "Teach Me This".
- **Independent Solve Flow**: Solves completed independently after a failed run trigger an in-app celebration and directly update the Student Knowledge Model with maximal positive evidence weight ($+1.0$).

---

### 5. AI Root-Cause Diagnostician
- **Trigger**: Explicit user request on a failed submission or execution error.
- **Payload & Boundaries**: Sends sanitized code and compiler error messages with prompt-injection defense delimiters.
- **Output Schema**: Validated via strict Zod schema: `rootCause`, `explanation`, `underlyingConcept`, `bugCategory`, `severity`, and `confidence`.
- **Pedagogical Rule**: The diagnostician explains the underlying mental model and concept without immediately outputting the copy-paste solution.
- **Mitigation Invariant**: Prompt injection defenses/mitigations are implemented, including input delimiting, structured output validation, and backend authorization boundaries. Prompt injection is not proven eliminated.

---

### 6. Progressive Hint Engine
- **Progression Tiers**:
  - **Level 1 (Nudge)**: Small contextual nudge pointing towards the relevant lines or error type.
  - **Level 2 (Concept Reminder)**: Explains the fundamental C language rule involved (e.g. pointer dereferencing, buffer limits).
  - **Level 3 (Stronger Guidance)**: Actionable recommendation on what logic or syntax to modify.
  - **Level 4 (Almost Solution)**: Concrete code structure or pseudocode approaching the fix.
  - **Explicit Solution Reveal**: Optional final step requiring explicit secondary confirmation to display the complete solution.
- **Strict Non-Skipping**: Students cannot request Level 3 without having unlocked Levels 1 and 2 (returns 409 sequence violation).
- **Idempotency**: Duplicate requests for the current level return cached hints without duplicate database writes.

---

### 7. Code Health Report
- **5 Evaluation Dimensions**:
  1. *Syntax*: Code correctness and compliance with standard C99 idioms.
  2. *Logic*: Algorithm correctness, loop termination, and corner cases.
  3. *Memory Safety*: Buffer overflows, pointer validity, memory leaks, and uninitialized reads.
  4. *Readability*: Variable naming, code formatting, and modularity.
  5. *Efficiency*: Time and space complexity considerations.
- **Scoring Invariant**: Categorical statuses (`HEALTHY`, `WARNING`, `ERROR`, `UNKNOWN`). No arbitrary black-box numeric scores.

---

### 8. Teach Me This
- **Interactive Code Selection**: Student highlights a specific code snippet or compiler message.
- **Length Constraint**: Enforces maximum snippet length (2,000 characters) to prevent prompt abuse or denial-of-service.
- **Structured Breakdown**: Explains syntax, line-by-line semantics, common mistakes, and best practices.

---

### 9. Student Knowledge Model & Mastery Engine
- **Deterministic Math**: Mastery score is deterministically computed from bounded evidence weights:
  - Independent Success: $+1.0$
  - Hint Level 1 Success: $+0.70$
  - Hint Level 2 Success: $+0.50$
  - Hint Level 3 Success: $+0.35$
  - Hint Level 4 Success: $+0.20$
  - Solution Revealed Success: $+0.05$
  - Failure: $-0.35$
- **Recency Decay & Trend**: Evaluates confidence (`low`, `moderate`, `high`) and trajectory trend (`improving`, `stable`, `declining`, `insufficient_data`).
- **AI Boundary Invariant**: The LLM is strictly forbidden from directly assigning or overriding student mastery scores.

---

### 10. Personalized Learning Path Engine
- **Graph & DAG Validation**: Curriculum concepts are structured as a Directed Acyclic Graph (DAG) with prerequisites.
- **Path Selection**: Evaluates student mastery states against prerequisite constraints to recommend highest-priority target concepts.
- **Blocked Status**: Concepts whose prerequisites have not reached $\ge 65\%$ mastery are flagged as blocked with explanations.

---

### 11. Progress Tracking & Learning Analytics
- **Aggregated Metrics**: Total attempts, solved count, independent solve percentage, first-try success rate, hint usage patterns, and historical mastery trends.
- **Recurring Misconceptions**: Highlights repeated conceptual weaknesses across diagnostic sessions.

---

### 12. Submission & Execution History
- **Audit Log**: User-scoped history of past executions with timestamp, duration, execution status, language, and code snippet.
- **IDE Quick-Load**: "Load in IDE" action allows re-opening past submissions into `/doctor`.

---

### 13. Student Dashboard
- **Live KPIs**: Pulls verified data from `/api/progress` and `/api/learning/path`.
- **Actionable Focus**: Displays top recommended concepts and recurring pitfalls.

---

### 14. Security Center & Threat Model
- **Live Status Registry**: Reports real status of all security controls: Fail-closed sandbox, auth context derivation, schema validation, prompt-injection defenses, and secret isolation.
- **Truthful Status**: Distinguishes `CONFIG_VERIFIED`, `STATICALLY_VERIFIED`, and `TEST_VERIFIED` from `LIVE_VERIFIED`. Reports `BLOCKED` for Docker runtime when unavailable and `NOT_VERIFIED` for remote Supabase RLS.

---

### 15. Cross-User Data Isolation
- **Tenant Boundaries**: Submissions, diagnoses, hints, mastery events, progress metrics, and history records belonging to User A are strictly inaccessible to User B (returning 404 without leaking existence).
- **Row-Level Security (RLS)**: Policies defined at database schema layer; application layer enforces user-scoped repository filtering.

---

### 16. Graceful Failure & Resilience
- **Sandbox Unavailable**: Returns clean `system_error` status without falling back to dangerous host execution.
- **AI Outage / Timeout**: Returns structured error notice without corrupting session or database state.
- **Validation Rejection**: Rejects malformed or oversized payloads with HTTP 400 and structured error response.
- **Error Sanitization**: `sanitizeError` suppresses internal database credentials and stack traces in production.
