# CodeDoctor — Phase 20A: Local Product Demo Mode

## 1. What is Demo Mode?

**Demo Mode** is a development-only, deterministic demonstration capability for CodeDoctor. It allows developers, evaluators, and stakeholders to experience the complete end-to-end CodeDoctor product and pedagogical learning flow on any local development machine without requiring cloud accounts, external API keys, container daemons, or virtual machines.

---

## 2. Why Does Demo Mode Exist?

In earlier development phases (Phases 1–19), CodeDoctor established:
- A strict fail-closed execution boundary requiring an active Linux Docker container daemon.
- Multi-tenant data isolation and Row-Level Security (RLS) policies targeting PostgreSQL/Supabase.
- AI diagnostician, hint generation, and code health providers integrating Google Gemini.

When developing locally on Windows or any workstation without Docker CLI/daemon, WSL2 Linux containers, remote Supabase instances, or Gemini API keys, the application previously failed closed (safely denying execution).

Demo Mode bridges this gap for local product demonstration without weakening or bypassing any production security boundaries.

---

## 3. How to Enable Demo Mode

Demo Mode is explicitly enabled via environment variables. Add or ensure the following in your `.env.local` or environment:

```bash
# Enable Demo Mode in non-production environments
CODEDOCTOR_DEMO_MODE=true
NEXT_PUBLIC_CODEDOCTOR_DEMO_MODE=true
```

> **CRITICAL SAFETY INVARIANT**:
> Demo Mode is hard-coded to **FAIL CLOSED / DISABLE** whenever `NODE_ENV === "production"`. It can never be activated accidentally in production.

---

## 4. How to Start CodeDoctor Locally

```bash
# 1. Install dependencies
npm install

# 2. Start Next.js development server
npm run dev
```

Open your browser to:
[http://localhost:3000](http://localhost:3000)

---

## 5. How to Run the End-to-End Demo

1. **Launch IDE**: Open `/doctor`.
2. **Observe UI Indicator**: A golden `DEMO MODE` banner appears across the top, indicating that execution results are simulated and external cloud infrastructure is inactive.
3. **Compiler Mode (Quiet)**: Keep the *CodeDoctor AI Toggle* **OFF** to experience standard compiler IDE behavior.
4. **CodeDoctor Mode (Pedagogical)**: Switch the *CodeDoctor AI Toggle* **ON**.
5. **Load Broken Example**: Click the **Broken scanf (Demo)** preset button or enter:
   ```c
   #include <stdio.h>

   int main() {
       int number;
       scanf("%d", number);
       printf("%d\n", number);
       return 0;
   }
   ```
6. **Run Code**: Click **Run Code**. Observe the deterministic simulated runtime crash (`Segmentation fault (core dumped)`).
7. **Pedagogical Diagnosis**: Click **Diagnose with CodeDoctor**. Observe the root-cause diagnosis identifying the *Variable Value vs. Memory Address* misconception.
8. **Code Health**: Click **Code Health Report** to view the 5-dimension pedagogical radar evaluation.
9. **Progressive Hints**: Request Hint 1 (Nudge), Hint 2 (Concept), Hint 3 (Guidance), and Hint 4 (Near Solution). Notice strict sequential progression.
10. **Teach Me This**: Highlight `&number` or `scanf` in the code editor, and click **Teach Me This** for an on-demand Socratic concept breakdown.
11. **Fix & Verify**: Modify `scanf("%d", number);` to `scanf("%d", &number);` (or click **Fixed scanf (Demo)**) and click **Run Code**. Observe the successful clean exit (Exit Code 0).
12. **Explore Learning Model**: Visit `/progress`, `/topics`, and `/dashboard` to see updated student knowledge mastery and personalized learning paths.
13. **Inspect Security Center**: Visit `/security` to verify that Docker and remote Supabase remain truthfully labeled as `BLOCKED` / `NOT_VERIFIED`.

---

## 6. What Functionality is Simulated vs. Real

| Subsystem | Demo Mode Implementation | Production Implementation |
| :--- | :--- | :--- |
| **IDE & Editor UI** | **REAL** (Full interactive Next.js components) | **REAL** |
| **C Execution** | **SIMULATED** (Deterministic scenario matcher) | **REAL** (Hardened Linux Docker Container) |
| **Pedagogical AI** | **REAL / MOCK** (Deterministic Mock Providers) | **REAL** (Google Gemini 2.5 Flash / Pro) |
| **Database & Repositories**| **SIMULATED** (In-Memory Demo Repositories) | **REAL** (Supabase PostgreSQL with RLS) |
| **Session / Auth** | **SIMULATED** (`Demo Student` context) | **REAL** (Supabase Auth / Google / Email) |
| **Knowledge Engine** | **REAL** (Authentic mastery calculation engine) | **REAL** |
| **Learning Path** | **REAL** (Prerequisite DAG resolution engine) | **REAL** |
| **Security Center** | **REAL** (Authentic registry & posture display) | **REAL** |

---

## 7. Dependencies Clarification

- **Docker**: **NOT REQUIRED** for local demo. (Required for real isolated execution in production).
- **WSL2 / Linux VM**: **NOT REQUIRED** for local demo.
- **Supabase Cloud / PostgreSQL**: **NOT REQUIRED** for local demo. (In-memory repositories manage demo state).
- **Google Gemini API Key**: **NOT REQUIRED** for local demo. (Deterministic mock providers supply structured responses).

---

## 8. Why Simulated Execution is NOT a Security Sandbox

> **VERY IMPORTANT SAFETY DISTINCTION**:
> Simulated execution in Demo Mode is **NOT** a code sandbox. It does NOT interpret or execute arbitrary user code. It strictly matches bounded known demo patterns and returns canned outputs.
>
> CodeDoctor **NEVER** falls back to executing student code on the host OS via `child_process`, `exec`, `spawn`, `eval`, `new Function`, `powershell`, `cmd.exe`, or `bash`.

---

## 9. How Production Differs from Demo Mode

In production:
1. `CODEDOCTOR_DEMO_MODE` is disabled (`NODE_ENV === "production"`).
2. Code execution requests route strictly to `DockerSandboxExecutionBackend`. If Docker is unavailable, the system **fails closed**.
3. Repositories route strictly to `Supabase*Repository` enforcing database-level Row Level Security (RLS).
4. AI diagnoses and progressive hints are generated live via `GeminiDiagnosticianProvider` with strict schema validation.
5. All sessions require cryptographically signed Supabase Auth JWT cookies.

---

## 10. How to Reset Demo State

To restore the demo user to their initial state (resetting submissions, diagnoses, unlocked hints, and restoring default mastery scores):
- Click **Reset Demo State** on the top `DEMO MODE` banner in the UI, OR
- Send a `POST` request to `/api/demo/reset`.

---

## 11. How to Disable Demo Mode

To return to standard mode:
1. Remove or set `CODEDOCTOR_DEMO_MODE=false` in `.env.local`.
2. Restart the Next.js development server (`npm run dev`).
