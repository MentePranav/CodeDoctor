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
