# CodeDoctor — End-to-End Test Plan & User Journey Specification

## Overview
This document specifies the complete, end-to-end user journeys for the **CodeDoctor** AI debugging and programming-learning platform. It defines expected behaviors, integration contracts, failure boundaries, and security invariants across all 16 core subsystems.

---

## Journey Chapters

### 1. Authentication
- **Unauthenticated Access**: Direct navigation to protected routes (`/dashboard`, `/history`, `/progress`, `/topics`, `/settings`) must require authentication without leaking sensitive user telemetry or database records.
- **Authenticated Identity**: Session context is securely derived on the server from the session cookie / Supabase Auth context. Client-supplied `userId` values in API request payloads are strictly ignored or validated against the server-verified session identity.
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
- **Execution Flow**: User submits code $\rightarrow$ payload sent to `/api/execution/run` $\rightarrow$ isolated execution sandbox receives code $\rightarrow$ raw stdout/stderr and exit code returned to terminal.
- **Isolation Invariant**: Zero automated AI diagnosis calls, hints, or popups occur in this mode.

---

### 4. CodeDoctor Mode (CodeDoctor Toggle = ON)
- **Activation**: User toggles the CodeDoctor switch ON to request Socratic learning assistance.
- **Assistance Controls**: Activates the AI side-panel with interactive action buttons: "Diagnose Error", "Request Hint", "Code Health Report", and "Teach Me This".
- **Independent Solve Flow**: Solves completed independently after a failed run trigger an in-app celebration and directly update the Student Knowledge Model with maximal positive evidence weight ($+1.0$).

---

### 5. AI Root-Cause Diagnostician
- **Trigger**: Explicit user request on a failed submission or execution error.
- **Payload & Boundaries**: Sends sanitized code and compiler error messages with prompt-injection defense delimiters.
- **Output Schema**: Validated via strict Zod schema: `rootCause`, `whyItHappens`, `conceptInvolved`, and `category`.
- **Pedagogical Rule**: The diagnostician explains the underlying mental model and concept without immediately outputting the copy-paste solution.

---

### 6. Progressive Hint Engine
- **Progression Tiers**:
  - **Level 1 (Nudge)**: Small contextual nudge pointing towards the relevant lines or error type.
  - **Level 2 (Concept Reminder)**: Explains the fundamental C language rule involved (e.g. pointer dereferencing, buffer limits).
  - **Level 3 (Stronger Guidance)**: Actionable recommendation on what logic or syntax to modify.
  - **Level 4 (Almost Solution)**: Concrete code structure or pseudocode approaching the fix.
  - **Explicit Solution Reveal**: Optional final step requiring explicit secondary confirmation to display the complete solution.
- **Strict Non-Skipping**: Students cannot request Level 3 without having unlocked Levels 1 and 2.
- **Idempotency**: Duplicate requests for the current level return cached hints without duplicate database writes.

---

### 7. Code Health Report
- **5 Evaluation Dimensions**:
  1. *Syntax*: Code correctness and compliance with standard C99 idioms.
  2. *Logic*: Algorithm correctness, loop termination, and corner cases.
  3. *Memory Safety*: Buffer overflows, pointer validity, memory leaks, and uninitialized reads.
  4. *Readability*: Variable naming, code formatting, and modularity.
  5. *Efficiency*: Time and space complexity considerations.
- **Scoring Invariant**: Categorical statuses (`healthy`, `warning`, `critical`, `unknown`). No arbitrary black-box numeric scores.

---

### 8. Teach Me This
- **Interactive Code Selection**: Student highlights a specific code snippet or compiler message.
- **Length Constraint**: Enforces maximum snippet length (e.g., 500 characters) to prevent prompt abuse or denial-of-service.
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
- **Recency Decay & Laplace Smoothing**: Evaluates confidence (`low`, `moderate`, `high`) and trajectory trend (`improving`, `stable`, `declining`).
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
- **Actionable Focus**: Displays top 3 recommended concepts and recurring pitfalls.

---

### 14. Security Center & Threat Model
- **Live Status Registry**: Reports real status of all security controls: Fail-closed sandbox, auth context derivation, schema validation, prompt-injection defense, and secret isolation.
- **Truthful Status**: Clearly distinguishes `CONFIG_VERIFIED` / `STATIC_VERIFIED` from `LIVE_VERIFIED` and reports `BLOCKED` for Docker runtime when unavailable.

---

### 15. Cross-User Data Isolation
- **Tenant Boundaries**: Submissions, diagnoses, hints, mastery events, progress metrics, and history records belonging to User A are strictly inaccessible to User B.
- **Row-Level Security (RLS)**: Policies enforce user ownership at the database and repository layers.

---

### 16. Graceful Failure & Resilience
- **Sandbox Unavailable**: Returns clean `UNAVAILABLE` status without falling back to dangerous host execution.
- **AI Outage / Timeout**: Returns graceful fallback diagnosis or error notice without corrupting session or database state.
- **Validation Rejection**: Rejects malformed or oversized payloads with HTTP 400 and structured error response.
