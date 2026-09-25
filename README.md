**still working on the project. you can contribute if you'd like to


# CodeDoctor — Online Compiler & Socratic AI Tutor

> **"An AI that doesn't just fix your code. It diagnoses why you're stuck and teaches you how to fix it yourself."**

CodeDoctor is a modern, full-stack **online compiler and AI-assisted programming learning platform** built with Next.js 15, TypeScript, Tailwind CSS, and PostgreSQL (Supabase).

---

## 🌟 Core Product Experience

### 1. Plain Online Compiler by Default (`/`)
* **Distraction-Free Compiler**: The homepage `/` provides a clean, fast online C compiler.
* **Standard Starter Code**: Pre-populated with a clean, runnable `Hello, World!` C template.
* **Interactive Console**: Supports standard input (stdin), compiler output (stdout/stderr), exit codes, and execution timings.
* **Quiet Experience**: Zero automatic diagnosis cards, zero hint popups, zero marketing noise, and zero background AI requests on initial load.

### 2. Opt-in CodeDoctor Mode (`/doctor`)
When a student is stuck on a compiler error, logical bug, or runtime failure, switching the mode selector to **CodeDoctor** activates pedagogical learning features:
* **Socratic AI Diagnosis**: Explains the root conceptual cause of an error without giving away the direct code fix.
* **4-Level Progressive Hints**: Nudges the student step-by-step from small conceptual reminders to specific guidance.
* **Code Health Report**: Grades code across 4 dimensions: *Correctness*, *Readability*, *Memory Safety*, and *Structure*.
* **"Teach Me This"**: Highlight any code fragment to receive an interactive, concise or deep explanation of the underlying concept.
* **Student Knowledge Model & Learning Paths**: Tracks topic mastery across C concepts (pointers, arrays, memory management, syntax) and generates personalized next-step learning recommendations.

---

## 🏛️ Cloud Architecture & Separation of Concerns

CodeDoctor is architected as a **distributed four-tier cloud system** where untrusted student code execution, state persistence, AI inference, and web serving are physically and logically segregated.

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
                 | - Plain Compiler IDE  |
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

### Critical Architectural Invariants
1. **Zero Laptop Runtime Dependency**: The user's laptop is **NOT** part of the production runtime architecture. Code execution, database persistence, and AI inference are hosted remotely.
2. **Zero Host Execution on Next.js Server**: The Next.js web application NEVER compiles or executes user C code directly (`child_process`, `exec`, `spawn`, `eval`, and native compilers are prohibited).
3. **Fail-Closed Remote Execution**: Execution requests are dispatched to a dedicated Linux host running Docker containers via `RemoteExecutionBackend`. If the runner is unreachable or invalid, execution safely fails closed.
4. **Untrusted Boundary Validation**: All incoming requests and remote responses (from both LLMs and Execution runners) undergo strict runtime validation via Zod schemas.

---

## 🔐 Security & User Isolation

* **Server-Derived Authentication**: User identity is derived strictly from verified Supabase session cookies; client-provided `userId` parameters are discarded at the policy boundary.
* **Row-Level Security (RLS)**: PostgreSQL tables enforce `auth.uid() = user_id` on all submissions, diagnoses, hints, mastery, and learning events.
* **Server-Side Secret Containment**: `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and `REMOTE_EXECUTION_SERVICE_SECRET` are strictly server-only and never exposed to client bundles.
* **Hardened Docker Sandbox Config**: Containers run with non-root UID (`10001:10001`), read-only root filesystems, network disabled (`--network none`), all capabilities dropped (`--cap-drop ALL`), `no-new-privileges`, 256MB RAM limits, 1.0 CPU, and 32 PIDs.

---

## 🛠️ Local Demo Mode (Development / Offline Testing)

To allow complete product demonstration without requiring external cloud accounts or Linux containers:
```bash
# Enable in-memory simulated execution and deterministic mock AI
CODEDOCTOR_DEMO_MODE=true
NEXT_PUBLIC_CODEDOCTOR_DEMO_MODE=true
```

* **Simulated Execution**: Returns deterministic compiler outputs for standard C code samples without invoking native compilers or shells.
* **Simulated AI**: Returns structured Socratic diagnoses and progressive hints without external API calls.
* **Production Guard**: Demo Mode is automatically deactivated when `NODE_ENV=production`.

---

## 📁 Repository Structure

```text
codedoctor/
├── app/                  # Next.js App Router (Compiler UI, CodeDoctor, Dashboard, APIs)
├── components/           # UI components (Editor, Console, Navbar, Cards, Modals)
├── config/               # Constants, languages, limits, and environment schemas
├── docker/               # Hardened Dockerfile & sandbox runner scripts
├── docs/                 # Architectural specifications, security audits, and contracts
│   ├── CLOUD_ARCHITECTURE.md
│   ├── REMOTE_EXECUTION_CONTRACT.md
│   ├── DEPLOYMENT_BLOCKERS.md
│   ├── SECURITY.md
│   └── DATABASE.md
├── lib/                  # External service boundaries, validation, execution backends
│   ├── ai/               # Gemini AI & Mock providers
│   ├── auth/             # Supabase SSR session & auth handlers
│   ├── execution/        # RemoteExecutionBackend, DockerSandbox, DemoBackend
│   ├── security/         # Security status registry & adversarial audits
│   └── validation/       # Zod runtime schemas
├── server/               # Repositories, authorization policies, and domain services
├── supabase/             # PostgreSQL database schemas, triggers, and RLS migrations
├── tests/                # Unit, integration, API, and security test suites (342+ tests)
└── types/                # TypeScript domain models and interfaces
```

---

## 🧪 Verification Commands

```bash
# TypeScript type check
npm run typecheck

# ESLint check
npm run lint

# Automated Vitest test suite (342 unit, API, integration, and security tests)
npm run test

# Production build
npm run build
```

---

## 📊 Truthful Verification Status (Security Center)

| Control Area | Verification Level | Notes |
| :--- | :--- | :--- |
| **Server-Derived Auth Session** | `TEST_VERIFIED` | Verified across API routes & session tests |
| **User Data Isolation & IDOR** | `TEST_VERIFIED` | Verified across multi-tenant adversarial test suites |
| **Host Execution Prevention** | `STATICALLY_VERIFIED` | 0 native execution primitives on Next.js server |
| **Remote Execution Contract** | `TEST_VERIFIED` | Validated via `RemoteExecutionBackend` contract tests |
| **AI Output Validation** | `TEST_VERIFIED` | Zod schemas quarantine all LLM outputs |
| **Prompt Injection Defense** | `STATICALLY_VERIFIED` | Layered delimiting & schemas; not claimed 100% eliminated |
| **Remote Supabase Live RLS** | `NOT_VERIFIED` / `CONFIG_VERIFIED` | SQL migrations ready; live tests pending remote DB |
| **Live Remote Docker Daemon** | `BLOCKED` / `CONFIG_VERIFIED` | Container specs ready; live tests pending remote host |
