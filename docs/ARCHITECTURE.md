# CodeDoctor — System Architecture & Engineering Blueprint

## 1. Product Vision & Core Mission

CodeDoctor is an AI-powered debugging and computer-science learning platform founded on the philosophy:

> **"An AI that doesn't just fix your code. It diagnoses why you're stuck and teaches you how to fix it yourself."**

The platform bifurcates into two distinct operational modalities:
- **CodeDoctor Toggle OFF (Standard IDE Mode)**: High-performance online compiler experience. The student writes code, inputs data, compiles/runs, and receives raw stdout, stderr, and compiler diagnostic output.
- **CodeDoctor Toggle ON (AI Diagnostician & Tutor Mode)**: Pedagogical analysis engine activating root-cause diagnosis, progressive Socratic hints (Levels 1–5), Code Health Reports, Misconception Detection, and Student Knowledge Model mastery tracking.

---

## 2. Multi-Tier System Topology

CodeDoctor is designed with strict layer decoupling, isolating presentation, domain logic, data persistence, AI generation, and code execution.

```mermaid
graph TD
    Browser[Browser / Client UI] -->|HTTPS / Next.js Actions / API| Server[Next.js Application Server]
    
    subgraph Server Boundaries
        Server --> AuthContext[Server-Side Auth Context & Session]
        AuthContext --> PolicyEngine[Authorization Policy Engine]
        PolicyEngine --> DomainServices[Application & Domain Services]
        DomainServices --> Repositories[Repository Layer / Data Access]
    end

    Repositories -->|PostgreSQL Wire / RLS| Supabase[(PostgreSQL / Supabase)]
    DomainServices -->|Untrusted Schema Validation| AIService[AI Diagnostic Service]
    DomainServices -->|Isolated HTTP / gRPC| SandboxRunner[Isolated Sandbox Execution Worker]

    subgraph Untrusted Boundaries
        AIService
        SandboxRunner
    end
```

---

## 3. Layer Responsibilities & Architectural Invariants

### 3.1 Browser / Client Layer (Presentation)
- **Role**: Renders UI components, captures user input, provides Monaco/code editing, and manages optimistic UI transitions.
- **Security Posture**: **Untrusted**.
- **Rule**: Client-side inputs, parameters, or declared user IDs must never be trusted. Authorization decisions must never be evaluated in browser state.

### 3.2 Application Server Layer (Next.js App Router / Server Actions / Route Handlers)
- **Role**: Verifies incoming authentication tokens/cookies, establishes `AuthenticatedContext`, validates request payloads using runtime schemas (Zod), evaluates business rules, and formats sanitized error responses.
- **Separation**: React components never interact directly with database clients. All mutations pass through domain services.

### 3.3 Domain Services & Policy Layer (`server/services`, `server/policies`)
- **Role**: Encapsulates core business logic, mastery state transitions, progressive hint unlocking, and access authorization checks (`AuthorizationPolicy`).
- **Data Isolation**: Ensures that entity creation automatically binds the authenticated session's `userId`, completely discarding any client-provided user identifier to prevent Insecure Direct Object References (IDOR).

### 3.4 Repository Layer (`server/repositories`)
- **Role**: Abstract interface defining data access patterns (`IUserRepository`, `ISubmissionRepository`, `IDiagnosisRepository`, `IMasteryRepository`).
- **Query Isolation**: Every database query retrieving or mutating user-owned data must include an explicit user filter (`WHERE user_id = :authenticatedUserId`) in addition to database-level Row Level Security (RLS).

### 3.5 External AI Diagnostic Service (`lib/ai`)
- **Role**: Large Language Model diagnostic engine (e.g. Gemini 2.5 Flash).
- **Security Boundary**: **Untrusted External Dependency**.
- **Rule**: Raw LLM output is never trusted or persisted blindly. It must be parsed and verified against strict Zod schemas (`aiDiagnosisResponseSchema`) before reaching domain services or the client.

### 3.6 Isolated Code Execution Sandbox Boundary (`lib/execution`)
> **Phase 1 Implementation Status**:
> - **Currently Implemented**: The TypeScript execution interface contract ([`lib/execution/sandbox.ts`](file:///C:/Users/Home/.gemini/antigravity-ide/scratch/codedoctor/lib/execution/sandbox.ts)), architectural boundary definition, and intended resource limit constants ([`config/constants.ts`](file:///C:/Users/Home/.gemini/antigravity-ide/scratch/codedoctor/config/constants.ts)).
> - **Not Yet Implemented**: The actual remote execution service, container isolation, CPU enforcement, memory enforcement, PID enforcement, and network isolation are NOT implemented in Phase 1. Arbitrary user code is not executed and is not currently sandboxed.
>
> **Future Sandbox Requirements (Phase 2+)**:
> - **Role**: Dedicated remote/sidecar execution microservice to safely run multi-language student code.
> - **Security Boundary**: **Quarantined Microservice**.
> - **Rule**: Student code will **NEVER** execute inside the Next.js application process. In future phases, execution will be offloaded to hardened, containerized sandboxes with cgroups, memory limits, process limits, and network isolation.

---

## 4. Forbidden Architectural Anti-Patterns

The following patterns are strictly forbidden across the CodeDoctor codebase:

```
❌ FORBIDDEN: Direct React Component to Database Access
   React Component  ───►  Database / SQL Query

✅ REQUIRED: Multi-Tier Authorization Pipeline
   React Component  ───►  API / Server Action  ───►  Auth Verification  ───►  Policy  ───►  Service  ───►  Repository  ───►  Database
```

```
❌ FORBIDDEN: Trusting Client-Provided Identity
   POST /api/submissions  { userId: "victim_user_id", code: "..." }
   ───► Database queries with "victim_user_id"

✅ REQUIRED: Identity Derivation from Verified Session
   POST /api/submissions  { code: "..." }  (Bearer / Cookie)
   ───► Server verifies session token
   ───► Server extracts context.userId
   ───► Repository saves with verified context.userId
```

---

## 5. Technology Stack Summary

| Layer | Selected Technology | Rationale |
|---|---|---|
| **Framework** | Next.js (App Router, React 19) | Modern full-stack React framework with server-side isolation |
| **Language** | TypeScript (Strict Mode) | Compile-time safety and domain modeling |
| **Styling** | Tailwind CSS | Utility-first, performant modern styling system |
| **Runtime Validation** | Zod | Runtime type safety and untrusted input defense |
| **Database** | PostgreSQL / Supabase | Relational integrity and native Row Level Security (RLS) |
| **Test Runner** | Vitest | ESM-native, fast, TypeScript-first test execution |
| **Authentication** | Supabase Auth (`@supabase/ssr`) | Cryptographically verified cookie sessions & multi-provider auth |

---

## 6. Authentication & Secure User Identity Architecture

CodeDoctor implements official Supabase Auth SSR for cookie-based session management in Next.js App Router:

```mermaid
sequenceDiagram
    autonumber
    actor Student as Student Browser
    participant Middleware as Next.js Middleware
    participant Server as Next.js Server / Action
    participant Supabase as Supabase Auth Engine

    Student->>Supabase: 1. Initiate Login (Google / Email Magic Link / Phone OTP)
    Supabase-->>Student: 2. Issues Auth Callback / Verification Token
    Student->>Server: 3. Hits /auth/callback (Exchanges Code for Session)
    Server-->>Student: 4. Sets HttpOnly, Secure Session Cookies
    Student->>Middleware: 5. Navigates to Protected Route (/dashboard, /doctor, etc.)
    Middleware->>Supabase: 6. Refreshes Session & Validates User via getUser()
    alt Valid Session
        Middleware-->>Student: 7a. Allows Navigation to Protected Route
        Student->>Server: 8. Requests Protected API / Service
        Server->>Supabase: 9. getAuthenticatedContext() calls supabase.auth.getUser()
        Server->>Server: 10. Enforces AuthorizationPolicy & Binds context.userId
    else Unauthenticated
        Middleware-->>Student: 7b. Redirects to /login?redirectTo=<safe_path>
    end
```

### 6.1 Supabase Client Separation
1. **Browser Client (`lib/auth/supabase-browser.ts`)**:
   - Initialized via `createBrowserClient` using public credentials (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
   - Used exclusively in React Client Components to initiate OAuth or request OTP tokens.
2. **Server Client (`lib/auth/supabase-server.ts`)**:
   - Initialized via `createServerClient` reading/writing cookies asynchronously via `next/headers`.
   - Used in Server Components, Server Actions, and Route Handlers.
3. **Middleware Client (`lib/auth/supabase-middleware.ts`)**:
   - Initialized via `createServerClient` mutating request/response headers in `middleware.ts`.
   - Ensures sessions are refreshed and prevents unauthenticated access to protected routes.

### 6.2 Canonical User Identity Model
The Supabase Auth `user.id` is the canonical primary identity across the entire system. Domain models (submissions, diagnoses, hints, topic mastery) always link foreign keys directly to this verified ID:

```
Supabase Auth User (auth.users.id)
       │
       │ verified userId
       ▼
Application Domain Boundaries
       ├── Submissions (user_id)
       ├── Diagnoses (user_id)
       ├── Hints (user_id)
       ├── Topic Mastery (user_id, concept_id)
       └── Learning Paths & Progress
```

---

## 7. Database Persistence & Row-Level Security Architecture (Phase 3)

The persistence tier utilizes PostgreSQL managed via Supabase, with complete database-enforced multi-tenant isolation.

```mermaid
graph TD
    subgraph Server Application Context
        AuthCtx[getAuthenticatedContext] -->|verified userId| Service[Domain Service]
        Service -->|explicit user_id filter| Repo[Supabase Repository]
    end

    subgraph PostgreSQL Database Engine
        Repo -->|JWT Bearer / auth.uid| Tables[Public Schema Tables]
        subgraph RLS Engine
            Tables -->|auth.uid = user_id| RLSCheck{RLS Policy Check}
            RLSCheck -->|Pass| RowAccess[Permitted Row Access]
            RLSCheck -->|Deny| EmptyResult[Empty Rowset / Error]
        end
        subgraph Relational Integrity
            SubTable[(submissions)] -->|Composite FK: submission_id, user_id| DiagTable[(diagnoses)]
            DiagTable -->|Composite FK: diagnosis_id, user_id| HintTable[(hints)]
        end
    end
```

### 7.1 Database Schema & Composite Foreign Keys
- **Tables**: `profiles`, `topics`, `submissions`, `diagnoses`, `hints`, `topic_mastery`.
- **Dual-Tier Ownership Integrity**: In addition to foreign key references (`submission_id -> submissions(id)`), child tables implement composite foreign keys (`(submission_id, user_id) REFERENCES submissions(id, user_id)`). This guarantees at the database storage engine layer that a user cannot attach a diagnosis or hint to another user's submission, eliminating cross-tenant pointer manipulation attacks.
- **Automated Profile Lifecycle**: Database triggers (`on_auth_user_created`) automatically populate `public.profiles` when new users are registered in `auth.users`.

### 7.2 Row-Level Security (RLS) Policy Matrix
Every table containing user data enforces Row Level Security (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY; ALTER TABLE ... FORCE ROW LEVEL SECURITY;`):
- `SELECT`: `auth.uid() = user_id` (or `auth.role() = 'authenticated'` for shared curriculum `topics`).
- `INSERT`: `auth.uid() = user_id` (with `CHECK (auth.uid() = user_id)`).
- `UPDATE`: `auth.uid() = user_id` (with `USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)`).
- `DELETE`: `auth.uid() = user_id` (with `USING (auth.uid() = user_id)`).

### 7.3 Repository Pattern & Dual-Tier Defense
Server repositories (`server/repositories/supabase/`) always execute queries using the authenticated user's client while supplying explicit `WHERE user_id = :userId` filters. This dual-tier defense ensures that if application-level filters are accidentally omitted, PostgreSQL RLS blocks cross-tenant leakage, and if RLS policies are misconfigured, application filters restrict results to the authenticated user.

---

## 8. Compiler / IDE & Execution Boundary Architecture (Phase 4)

The online compiler and execution layer is structured to enforce a strict boundary between the web application server and code execution.

```mermaid
graph TD
    Browser[Code Editor / Client UI] -->|POST /api/execution/run| APIRoute[Execution API Handler]
    APIRoute -->|Verify Session| Auth[getAuthenticatedContext]
    APIRoute -->|Validate Zod Schema| Validation[createSubmissionSchema]
    APIRoute -->|Dispatch with verified userId| Service[ExecutionService]
    
    subgraph Execution Boundary
        Service -->|Initial Record: pending| Repo[SubmissionRepository]
        Service -->|Execute Request| Backend[IExecutionBackend]
        
        subgraph Current Phase vs Future Phase
            Backend -.->|Current Phase 4| Placeholder[PlaceholderExecutionBackend\n(Safe Deterministic Notice)]
            Backend -.->|Future Sandbox Phase| SandboxRunner[Hardened Sandbox Runner\n(Isolated Container Microservice)]
        end
        
        Backend -->|Structured ExecutionResult| Service
        Service -->|Update with Output & Exit Code| Repo
    end

    Repo -->|Persist Result| Supabase[(PostgreSQL + RLS)]
    Service -->|Sanitized Result DTO| APIRoute
    APIRoute -->|JSON Response| Browser
```

### 8.1 Execution Pipeline Invariants
1. **Host Isolation**: Arbitrary user code is NEVER executed on the Next.js / Node.js application server.
2. **Deterministic Safe Placeholder**: In Phase 4, `PlaceholderExecutionBackend` provides safe, deterministic feedback (`status: system_error`, `stderr: Code execution backend is not configured in Phase 4`) without faking execution or calling system shells.
3. **Pluggable Backend**: The `IExecutionBackend` interface allows dropping in the future containerized execution runner without changing the API contract or domain service orchestration.
4. **Output Limits**: Server-side output truncation (`EXECUTION_CONSTRAINTS.MAX_OUTPUT_LENGTH`) protects the persistence tier and client from denial-of-service via log flooding.

---

## 9. AI Diagnostician Architecture & Untrusted AI Boundary (Phase 5)

The AI Diagnostician delivers structured pedagogical root-cause analyses while enforcing a strict trust boundary between external AI engines and internal persistence/authorization systems.

```mermaid
graph TD
    Client[CodeDoctor IDE / Client UI] -->|POST /api/diagnosis { submissionId }| APIRoute[Diagnosis API Handler]
    APIRoute -->|Verify Session| Auth[getAuthenticatedContext]
    APIRoute -->|Validate UUID| Schema[diagnoseRequestSchema]
    APIRoute -->|Dispatch authContext & submissionId| Service[DoctorService]

    subgraph Service & Authorization Boundary
        Service -->|Load Submission for userId| SubRepo[SubmissionRepository]
        SubRepo -->|Verify Owner Invariant| Policy[AuthorizationPolicy]
        Service -->|Check Existing Diagnosis| DiagRepo[DiagnosisRepository]
        Service -->|Build Sanitized DiagnosticianInput| PromptEngine[Prompt & Delimiter Engine]
    end

    subgraph Untrusted AI Boundary
        PromptEngine -->|Quarantined Code as Data| Provider[IDiagnosticianProvider]
        Provider -.->|Active Provider| Gemini[GeminiDiagnosticianProvider / External LLM]
        Provider -.->|Dev / Test Mode| Mock[MockDiagnosticianProvider / Deterministic Analysis]
        Provider -->|Raw Untrusted AI Output| SchemaValidator[aiDiagnosisResponseSchema\n(Strict Zod Quarantine)]
    end

    SchemaValidator -->|Validated Output| Service
    Service -->|Persist with verified userId| DiagRepo
    DiagRepo -->|PostgreSQL + RLS| Supabase[(PostgreSQL / Supabase)]
    Service -->|Sanitized Diagnosis DTO| APIRoute
    APIRoute -->|JSON Response| Client
```

### 9.1 AI Diagnostic Invariants
1. **AI as Untrusted Component**: Raw LLM output is never trusted, executed, or persisted without passing runtime schema validation (`aiDiagnosisResponseSchema`).
2. **Deterministic Ownership Binding**: The AI engine never determines or handles user identity. The backend derives `userId` strictly from `getAuthenticatedContext()`.
3. **Prompt-Injection Defense**: Student code is isolated within explicit boundary delimiters (`--- BEGIN UNTRUSTED STUDENT SOURCE CODE ---`) and treated strictly as data to be analyzed.
4. **Pedagogical Misconception Modeling**: Identifies mental model gaps (such as variable values vs memory addresses) with bounded confidence scores (0.0 to 1.0).

---

## 10. Progressive Hint Engine & Lifecycle (Phase 6)

The Progressive Hint Engine provides layered, Socratic guidance to empower students to solve coding obstacles independently before revealing the solution.

```mermaid
graph TD
    Client[CodeDoctor IDE / Client UI] -->|POST /api/hints { diagnosisId, level }| HintAPI[Hints API Handler]
    Client -->|POST /api/hints/reveal-solution { diagnosisId }| SolAPI[Solution Reveal API Handler]
    
    HintAPI -->|Verify Session & UUID| Auth[getAuthenticatedContext]
    SolAPI -->|Verify Session & UUID| Auth

    subgraph Service & Sequence Boundary
        HintAPI -->|Dispatch authContext, diagnosisId, level| HintService[HintService]
        SolAPI -->|Dispatch authContext, diagnosisId| HintService

        HintService -->|Verify Diagnosis Ownership| DiagRepo[DiagnosisRepository]
        HintService -->|Verify Submission Ownership| SubRepo[SubmissionRepository]
        HintService -->|Fetch Unlocked Hints| HintRepo[HintRepository]
        
        HintService -->|Check Sequence Rule: level == maxUnlocked + 1| SequenceGuard{Sequence Valid?}
        SequenceGuard -->|No: Level Skipped| SequenceErr[Reject 409 HINT_SEQUENCE_VIOLATION]
        SequenceGuard -->|Level Already Unlocked| Idempotency[Return Cached Hint from DB]
        SequenceGuard -->|Yes: Valid Next Level| PromptBuilder[Prompt & Delimiter Engine]
    end

    subgraph Untrusted AI Hint Boundary
        PromptBuilder -->|Framed Source Code + Telemetry| Provider[IHintProvider]
        Provider -.->|Active Provider| GeminiHint[GeminiHintProvider / Google Gemini API]
        Provider -.->|Dev / Test Provider| MockHint[MockHintProvider / Deterministic Mock]
        Provider -->|Raw Output| SchemaGuard[aiHintResponseSchema / aiSolutionRevealResponseSchema]
    end

    SchemaGuard -->|Validated Hint / Solution| HintService
    HintService -->|Persist to public.hints (RLS)| HintRepo
    HintRepo -->|PostgreSQL Storage| DB[(PostgreSQL / Supabase)]
    HintService -->|Sanitized DTO| Client
```

### 10.1 Progressive Hierarchy
1. **Level 1 (NUDGE)**: Small Socratic question or gentle observation.
2. **Level 2 (CONCEPT)**: Reminder of the underlying language specification or CS concept.
3. **Level 3 (GUIDANCE)**: Concrete structural direction (operator, parameter, or syntax element).
4. **Level 4 (NEAR_SOLUTION)**: Pinpointed guidance on the exact modification without full code giveaway.
5. **Solution Reveal (OPTIONAL & EXPLICIT)**: Controlled full code fix and explanation, recorded as learning telemetry for future mastery evaluation.

### 10.2 Server-Side Progression & Cost Protection Invariants
1. **Server-Enforced Sequence**: Clients cannot bypass earlier hint levels (e.g. requesting Level 3 before Level 2 returns `409 HINT_SEQUENCE_VIOLATION`).
2. **Deterministic Idempotency**: Re-requesting an already unlocked hint level returns the existing record from the database without invoking external AI inference.
3. **Strict Composite Ownership**: Every hint query and mutation asserts `auth.uid() = user_id` and enforces composite database foreign keys `(diagnosis_id, user_id)`.

---

## 11. Code Health Report Architecture (Phase 7)

The Code Health Report evaluates student submissions across 5 distinct dimensions of software quality without using arbitrary, ungrounded numerical scores.

```mermaid
graph TD
    Client[CodeDoctor IDE / Client UI] -->|POST /api/code-health { submissionId }| API[Code Health API Handler]
    API -->|Verify Session & AuthContext| Auth[getAuthenticatedContext]
    API -->|Validate UUID| Schema[codeHealthRequestSchema]
    API -->|Dispatch authContext & submissionId| Service[CodeHealthService]

    subgraph Service Synthesis & Deterministic Fact Engine
        Service -->|Load Submission for userId| SubRepo[SubmissionRepository]
        SubRepo -->|Verify Owner Invariant| Policy[AuthorizationPolicy]
        Service -->|Extract Observable Facts| FactEngine[Observable Facts Engine\n- Compiler Diagnostics / Warnings\n- Exit Codes & Status\n- Static Pattern Checks]
        Service -->|Build Sanitized Input| PromptEngine[Prompt & Delimiter Engine]
    end

    subgraph Untrusted AI Inference Boundary
        PromptEngine -->|Quarantined Code + Telemetry| Provider[ICodeHealthProvider]
        Provider -.->|Active Provider| Gemini[GeminiHealthProvider / Google Gemini API]
        Provider -.->|Dev / Test Mode| Mock[MockHealthProvider / Deterministic Mock]
        Provider -->|Raw AI JSON Output| AIQuarantine[aiCodeHealthResponseSchema\n(Strict Zod Quarantine)]
    end

    subgraph Hybrid Synthesis & Overall Status Calculation
        AIQuarantine -->|Validated Inferences| Synthesizer[Deterministic Health Synthesizer]
        FactEngine -->|Observable Facts| Synthesizer
        Synthesizer -->|Apply Dimension Rules & Disclaimers| ReportDTO[CodeHealthReport DTO]
    end

    ReportDTO -->|Sanitized JSON Response| API
    API -->|Deliver Report| Client
```

### 11.1 The Five Health Dimensions
1. **Syntax & Compilation (`syntax`)**: Analyzes compiler errors, parser failures, missing tokens, and language grammar rules.
2. **Logic & Execution Behavior (`logic`)**: Evaluates algorithmic correctness, runtime exit codes, loop termination, control flow, and edge conditions.
3. **Memory Safety & Bounds (`memory_safety`)**: Evaluates pointer usage, buffer bounds, uninitialized variables, format string safety, and resource leaks (with explicit non-proof disclaimers for C/C++).
4. **Code Readability & Style (`readability`)**: Evaluates variable naming, code structure, modularity, comments, formatting, and idiom adherence.
5. **Algorithm Efficiency & Resource Usage (`efficiency`)**: Evaluates computational complexity ($O(N)$ vs $O(N^2)$), unnecessary allocations, redundant passes, and execution time/memory footprints.

### 11.2 The "No Arbitrary Scores" Principle
Traditional automated graders often invent arbitrary scores (e.g. `73/100`) that mislead students and lack reproducible mathematical justification. CodeDoctor strictly adopts an **evidence-based dimensional status model**:
- `HEALTHY`: No defects or significant warnings observed across observable facts or AI analysis.
- `WARNING`: Minor issues, anti-patterns, style defects, or suboptimal efficiency observed.
- `ERROR`: Active compiler errors, runtime crashes, memory violations, or fatal logic defects observed.
- `UNKNOWN`: Insufficient evidence or un-evaluated state.

### 11.3 Deterministic Fact & AI Inference Synthesis Rules
1. **Observable Facts Overrule Inferences**: If the compiler emitted an error, the `syntax` dimension is deterministically set to `ERROR`, regardless of model inferences.
2. **Explicit Evidence Provenance**: Every piece of evidence explicitly tags its origin (`compiler_error`, `compiler_warning`, `exit_code`, `execution_status`, `static_check`, or `ai_inference`).
3. **Overall Status Determinism**:
   - If any dimension is `ERROR` $\rightarrow$ Overall status is `ERROR`.
   - Else if any dimension is `WARNING` $\rightarrow$ Overall status is `WARNING`.
   - Else if all evaluated dimensions are `HEALTHY` $\rightarrow$ Overall status is `HEALTHY`.
   - Else $\rightarrow$ `UNKNOWN`.
4. **Honest Limitations & Disclaimers**: Every dimension includes explicit scope disclaimers (e.g., passing static checks on a single test case does not mathematically prove memory safety or universal algorithmic correctness).

---

## 12. "Teach Me This" Pedagogical Architecture (Phase 8)

The "Teach Me This" feature enables learners to highlight any code snippet in the editor (up to 2,000 characters) and receive an immediate, beginner-friendly explanation answering:
- **"What does this piece of code mean?"**
- **"Why does it work this way?"**

```mermaid
graph TD
    Client[Code Editor / Client UI] -->|Select code snippet| Highlight[Selected Code: 1-2000 chars]
    Highlight -->|Click 'Teach Me This'| API[POST /api/teach]
    API -->|Verify Session & AuthContext| Auth[getAuthenticatedContext]
    API -->|Validate Zod Schema & Bounds| Schema[teachRequestSchema]
    API -->|Dispatch authContext & payload| Service[TeachService]

    subgraph Service & Authorization Boundary
        Service -->|Verify Submission Ownership| SubRepo[SubmissionRepository]
        SubRepo -->|Verify Owner Invariant| Policy[AuthorizationPolicy]
        Service -->|Fetch Linked Diagnosis Context| DiagRepo[DiagnosisRepository]
        Service -->|Format Quarantined Prompt| PromptEngine[Prompt & Delimiter Engine]
    end

    subgraph Untrusted AI Teaching Boundary
        PromptEngine -->|Quarantined Selected + Surrounding Code| Provider[ITeachProvider]
        Provider -.->|Active Provider| Gemini[GeminiTeachProvider / Google Gemini API]
        Provider -.->|Dev / Test Provider| Mock[MockTeachProvider / Deterministic Mock]
        Provider -->|Raw AI JSON Output| AIQuarantine[aiTeachResponseSchema\n(Strict Zod Quarantine)]
    end

    AIQuarantine -->|Validated Response| Service
    Service -->|Record Safe Telemetry (No Source Code)| Telemetry[TeachEvent Telemetry]
    Service -->|Structured TeachOutput DTO| API
    API -->|Deliver JSON Response| Client
    Client -->|Display Compact Modal| Modal[TeachMeThisModal UI]
```

### 12.1 Architectural Invariants & Product Boundary
1. **Not a Chatbot**: "Teach Me This" is strictly an on-demand code explainer. It does NOT implement open-ended multi-turn AI conversations, arbitrary prompt execution, or autonomous code generation.
2. **Strict Selection & Context Bounds**:
   - `MAX_SELECTED_CODE_CHARS`: 2,000 characters.
   - `MAX_SURROUNDING_CODE_CHARS`: 4,000 characters.
   - Selections exceeding bounds are rejected cleanly with validation errors.
3. **Multi-Tier Identity Derivation**: User identity is derived strictly from server-side cryptographic session cookies (`getAuthenticatedContext()`). Client-supplied user IDs are completely ignored.
4. **Controlled Depth Levels**: Default queries return `"concise"` explanations. Learners can click "Explain More" to retrieve an expanded `"deep"` conceptual breakdown without opening an unconstrained chat session.
5. **Privacy-Preserving Telemetry**: Usage events (`TeachEvent`) record only operational metadata (language, length, timestamp, detail level) and NEVER log raw student source code to server logs.
6. **Honest AI Disclaimer**: Teach Me This provides an AI-generated pedagogical explanation and is not a formal mathematical proof or guarantee of absolute correctness.

---

## 13. Student Knowledge Model & Deterministic Mastery Engine (Phase 9)

The Student Knowledge Model provides a server-controlled, deterministic representation of a learner's conceptual understanding across curriculum topics without relying on arbitrary LLM-generated scores or naive binary pass/fail grading.

```mermaid
graph TD
    subgraph Learning Activity & Evidence Sources
        Solve[Code Submission Outcome] -->|Independent / Assisted / Revealed / Failed| Ingestion[Learning Event Verification]
        Hints[Hint Request Sequence] -->|Hint 1-4 Tier Tracking| Ingestion
        Solution[Solution Reveal Event] -->|Level 5 Solution Unlocked| Ingestion
    end

    subgraph Service & Persistence Layer
        Ingestion -->|Record Verified Event| EventRepo[LearningEventRepository\n(learning_events Table, RLS)]
        EventRepo -->|Query Historical Chronology| Engine[Deterministic Mastery Engine\n(lib/learning/model.ts)]
    end

    subgraph Deterministic Mastery Formulation
        Engine -->|Apply Evidence Weights\n- Indep: +1.0\n- H1: +0.70, H2: +0.50\n- H3: +0.35, H4: +0.20\n- Solution: +0.05\n- Failure: -0.35| Weigher[Recency-Decayed Evidence Weighting]
        Weigher -->|Laplace Prior Baseline (B=1.0)| MathCalc[P / (P + N + B)\nBounded: 0.0 to 1.0]
        MathCalc -->|Classify Evidence Volume| Confidence[Confidence / Evidence Sufficiency\n(Low, Moderate, High)]
        MathCalc -->|Compute Trend Delta| Trend[Recent Trend\n(Improving, Stable, Declining)]
        MathCalc -->|Generate Deterministic Narrative| Narrative[MasteryExplanation]
    end

    MathCalc -->|Persist Cached State| MasteryRepo[TopicMasteryRepository\n(topic_mastery Table, RLS)]
    TopicRepo[TopicRepository\n(topics + topic_prerequisites)] -->|Prerequisite Graph DAG| Service[StudentKnowledgeService]
    MasteryRepo -->|User Masteries| Service
    Service -->|GET /api/learning/knowledge| ClientUI[StudentKnowledgeView UI]
```

### 13.1 Core Philosophical & Mathematical Principles
1. **Eventual Success is NOT Independent Mastery**: Solving a problem independently provides strong positive evidence ($+1.0$). Solving after unlocking Hint 1 ($+0.70$), Hint 2 ($+0.50$), Hint 3 ($+0.35$), or Hint 4 ($+0.20$) demonstrates assisted concept application, while revealing the solution provides negligible independent mastery evidence ($+0.05$).
2. **Mastery Score $\ne$ Evidence Confidence**:
   - `masteryScore`: The mathematical proportion of positive to negative recency-weighted evidence ($0.0 \dots 1.0$).
   - `confidence`: The sufficiency of evidence samples. $0-2$ events is `"low"`, $3-7$ is `"moderate"`, $\ge 8$ is `"high"`.
3. **Non-Destructive Failure Penalty**: A single failure introduces controlled negative evidence ($-0.35$), providing targeted feedback without erasing high established mastery.
4. **Recency-Weighted Evidence**: Recent learning attempts carry full $1.0\times$ weight, while older historical attempts decay smoothly to $0.5\times$, allowing struggling students to recover mastery over time.
5. **Prerequisites as Relational Data**: Topics define prerequisite relationships in `topic_prerequisites` table, forming a directed acyclic graph (DAG) evaluated dynamically at runtime.
6. **No Client-Supplied Mastery**: The client can never supply mastery percentages or claim independent success; the server derives evidence strictly from authenticated session state and historical hint/solution records.

---

## 14. Personalized Learning Path Engine (Phase 10)

The Personalized Learning Path Engine translates a student's Knowledge Model into a tailored, prerequisite-aware sequence of recommended next topics.

```mermaid
graph TD
    subgraph Input Domain State
        SKM[Student Knowledge Summary\n(Mastery, Confidence, Trend, History)] --> PathEngine[Personalized Learning Path Engine\n(lib/learning/path-engine.ts)]
        DAG[Topic Prerequisite Graph\n(topics + topic_prerequisites)] --> PathEngine
    end

    subgraph Deterministic Multi-Signal Evaluator
        PathEngine -->|Cycle & DAG Validation| Validator[Graph Integrity Validator\n(Kahn's Topological Sort)]
        Validator -->|Evaluate Prerequisites| BlockEngine[Prerequisite Blocker Engine]
        BlockEngine -->|Unsatisfied Prereqs| BlockedList[Blocked / Upcoming Topics]
        BlockEngine -->|Prereqs Satisfied| Scoring[Multi-Signal Topic Scorer]
        
        Scoring -->|Weakness Signal (W)| ScoreMath[Priority Formula:\nScore = W + Readiness + Trend + Confidence + Continuation]
        Scoring -->|Trend Urgency (Declining +0.15)| ScoreMath
        Scoring -->|Confirmed Struggle (Confidence +0.10)| ScoreMath
        Scoring -->|Downstream Dependency (+0.10)| ScoreMath
    end

    subgraph Path Generation & Output
        ScoreMath -->|Deterministic Sort:\nPriority DESC -> Evidence DESC -> TopicId ASC| Ranker[Top 4 Candidate Ranker]
        Ranker --> RecommendedList[Recommended Focus Topics\nwith Structured 'Why' Bullets]
        MasteredFilter[Mastery >= 0.65] --> MasteredList[Mastered Topics List]
        
        RecommendedList --> PathService[LearningPathService]
        BlockedList --> PathService
        MasteredList --> PathService
        PathService -->|GET /api/learning/path| UI[PersonalizedLearningPathView UI]
    end
```

### 14.1 Core Recommendation Rules
1. **Prerequisite-First Invariant**: Advanced topics with unsatisfied prerequisites are strictly placed in `blockedTopics` and never recommended before their prerequisites.
2. **Multi-Signal Priority Formula**:
   - **Weakness Signal**: Proportional to gap below $0.65$ benchmark ($0.40 \times \text{gap}$).
   - **Prerequisite Readiness**: $+0.25$ boost when all prerequisites are satisfied.
   - **Recent Trend**: $+0.15$ urgency boost for `declining` trajectories; $+0.05$ for `improving`.
   - **Evidence Confidence**: $+0.10$ boost when $\ge 3$ evidence events confirm real learning struggles.
   - **Downstream Dependency**: $+0.10$ boost for foundational concepts that unlock multiple downstream topics.
3. **Deterministic Tie-Breaking**: Stable sorting by `priority DESC` $\rightarrow$ `evidenceCount DESC` $\rightarrow$ `topicId ASC`.
4. **Zero LLM Dependency**: Recommendations and explanation reasons are generated strictly from mathematical algorithms and controlled templates.

---

## 15. Progress Tracking & Learning Analytics Architecture (Phase 11)

### 15.1 Architectural Distinction
- **Student Knowledge Model (Phase 9)**: *"What does the system currently estimate that this student knows?"*
- **Progress Tracking (Phase 11)**: *"How has this student's learning and performance changed over time?"*

Both layers consume the same authoritative server-persisted events (`learning_events`, `submissions`, `diagnoses`, `topic_mastery`), ensuring zero duplicate mastery formulas or competing algorithms.

```mermaid
flowchart TD
    subgraph Data Sources (PostgreSQL RLS)
        Events[(learning_events)]
        Subs[(submissions)]
        Diags[(diagnoses)]
        Masteries[(topic_mastery)]
        Topics[(topics)]
    end

    subgraph Service & Pure Engine Boundary
        Events & Subs & Diags & Masteries & Topics --> Service[ProgressTrackingService]
        Service -->|Extracts userId from session cookie| Engine[Deterministic Progress Engine]
        
        Engine --> OverviewCalc[Overview KPI Calculation:\nAttempts, Solves, First-Attempt %, Independent %, Avg Attempts, Avg Hints, Avg Solve Time]
        Engine --> HistoricalReconstruction[Historical Mastery Trajectory:\nStepwise mastery calculation from immutable events]
        Engine --> MisconceptionAggregator[Misconception Aggregator:\nRanked bug patterns & categories from diagnoses]
        Engine --> TimeWindows[Time Window Statistics:\n7-Day & 30-Day Activity and Mastery Deltas]
    end

    subgraph Presentation & API
        OverviewCalc & HistoricalReconstruction & MisconceptionAggregator & TimeWindows --> CompositeResponse[StudentProgressAnalytics]
        CompositeResponse --> API[GET /api/progress]
        API --> UI[ProgressAnalyticsView UI]
    end
```

### 15.2 Deterministic Metric Definitions
1. **Total Attempts**: Count of verified execution submissions or learning attempt events.
2. **Solved Count**: Count of discrete problems solved.
3. **First-Attempt Success Rate**: `firstAttemptSolves / totalProblemsAttempted`.
4. **Average Attempts to Solve**: `totalAttemptsOnSolved / solvedProblemsCount`.
5. **Average Hints Used**: `totalHints / totalProblemsAttempted`.
6. **Solution Reveal Rate**: `problemsWithSolutionReveal / totalProblemsAttempted`.
7. **Independent Success Rate**: `independentSolves / totalSolvedProblems`.
8. **Average Solve Duration**: `avg(solvedAt - firstAttemptAt)` for valid solve sessions ($0 \le \text{seconds} \le 86400$).
9. **Historical Mastery Timeline**: Stepwise calculation of topic mastery at each event timestamp using Phase 9's Laplace-smoothed calculation.
10. **Recurring Misconceptions**: Frequency-ranked aggregation of structured `bugCategory` and `underlyingConcept` occurrences across diagnoses.

---

## 16. Secure Code Execution Sandbox Architecture (Phase 12)

### 16.1 Execution Flow & Isolation Model
Untrusted C source code submitted by students is executed strictly inside disposable, hardened Linux containers. The Next.js / Node.js web server process **never** compiles or executes student code directly on the host system.

```mermaid
flowchart TD
    Browser[Student Browser] -->|POST /api/execution/run| API[Authenticated Execution API]
    API -->|Validates C Source & Stdin Limits| Service[ExecutionService]
    Service -->|Acquires Concurrency Slot| Guard[ConcurrencyGuard (Max 5 Global / 2 User)]
    Guard --> Backend[DockerSandboxExecutionBackend]
    
    subgraph Container Sandbox Boundary (Alpine Linux / GCC)
        Backend -->|Pipes Source over stdin stream| Container[Disposable Docker Container\nUID: 10001 (sandbox)\n--read-only root\n--network none\n--cap-drop ALL\n--security-opt no-new-privileges\n--memory 256m\n--cpus 1.0\n--pids-limit 32\n--tmpfs /workspace:64m]
        Container --> GCC[gcc -O2 main.c -o main\n(Compile Timeout: 3s)]
        GCC -->|On Compile Success| Binary[./main < stdin\n(Runtime Timeout: 3s)]
    end
    
    Binary --> OutputCap[Bounded Output Capture (Max 10k Chars)]
    OutputCap --> CleanUp[Container Cleanup: docker rm -f]
    CleanUp --> DB[(Update Submissions in DB)]
    DB --> Response[Sanitized ExecutionResultDTO]
```

### 16.2 Defense-in-Depth Container Controls
1. **Unprivileged User**: Runs as `sandbox:sandbox` (UID 10001, GID 10001). Root access is strictly prohibited.
2. **Read-Only Root Filesystem**: `--read-only` prevents mutations to system binaries or libraries.
3. **Ephemeral tmpfs Workspaces**: Code is compiled and run in isolated in-memory filesystems (`--tmpfs /workspace:rw,nosuid,size=64m`), wiped immediately on container exit.
4. **Network Disabled**: `--network none` completely blocks ingress and egress sockets.
5. **Resource Quotas**: Hard memory limit ($256\text{MB}$), CPU quota ($1.0\text{ CPU}$), and PID limit ($32\text{ processes}$) prevent fork bombs and CPU starvation.
6. **Dual Timeouts**: Independent $3\text{s}$ compilation timeout and $3\text{s}$ execution timeout with forceful container destruction.
7. **Zero Host Secrets**: No environment variables or host paths are mounted or exposed.
8. **Unavailable Fallback**: When container runtimes are unavailable in the host environment (e.g., Windows development without Docker), `UnavailableSandboxBackend` safely rejects runs without falling back to host execution.

---

## 17. Security Center & Verification Registry Architecture (Phase 13)

### 17.1 Real-Time Posture Transparency
Phase 13 introduces the **Security Center** (`/security`) and domain-level status registry (`lib/security/status-registry.ts`) to provide full transparency into CodeDoctor's verified security controls, environment boundaries, and defense-in-depth posture.

```mermaid
flowchart TD
    Browser[Security Center UI /security] -->|GET /api/security/status| Route[API Route /api/security/status]
    Route --> Registry[lib/security/status-registry.ts]
    
    subgraph Status Registry Domain Layer
        Registry --> Controls[20 Registered Security Controls across 6 Categories]
        Registry --> Levels[Explicit Verification Levels:\nLIVE_VERIFIED, CONFIG_VERIFIED, STATICALLY_VERIFIED, NOT_VERIFIED, BLOCKED]
        Registry --> Limits[Environment Boundaries:\nWindows Dev Machine: Docker Sandbox BLOCKED (Fail-Closed)\nRemote Supabase: NOT_CONFIGURED (Skipped)]
        Registry --> Summary[Summary Metrics:\nPass, Configured, Blocked, Not Verified, Warnings]
    end
    
    Registry --> Sanitize[Sanitized SecurityCenterState (0 Secrets/Credentials)]
    Sanitize --> Route
    Route --> View[SecurityCenterView Interactive Component]
```

### 17.2 Core Architectural Invariants
1. **Never Claim 100% Security**: Status descriptions use precise, objective classifications (`LIVE_VERIFIED`, `CONFIG_VERIFIED`, `STATICALLY_VERIFIED`, `NOT_VERIFIED`, `BLOCKED`).
2. **Environment Boundary Honesty**: Windows local development without Docker is prominently labeled as `BLOCKED` (with fail-closed mitigation); remote Supabase integration tests are labeled as `SKIPPED` / `NOT_CONFIGURED`.
3. **Zero Secrets in State**: `GET /api/security/status` returns sanitized status envelopes with zero API keys, JWTs, database URLs, or internal tokens.
4. **Adversarial Audit Matrix**: Documented in `docs/SECURITY_AUDIT.md` and verified by `tests/security/full-adversarial-audit.test.ts`.









