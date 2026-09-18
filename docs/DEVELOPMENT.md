# CodeDoctor — Development Safety Rules & Engineering Guidelines

## 1. The 14 Immutable Development Safety Rules

Every engineer and AI agent contributing to **CodeDoctor** must strictly follow these 14 development safety rules at all times:

1. **Never commit secrets**: Never commit `.env` files, API keys, database credentials, or private certificates to version control.
2. **Never hard-code credentials**: Use environment variables managed via `config/env.ts`.
3. **Never execute arbitrary user code in the application process**: All code execution must occur inside isolated, sandboxed container environments.
4. **Never trust client-side authorization**: All permissions, role checks, and ownership verifications must be computed server-side.
5. **Never use a frontend-provided user ID as proof of ownership**: Identity must always be derived from the verified server-side session context.
6. **Never bypass security controls just to make tests pass**: Tests must mirror real-world security invariants.
7. **Never disable authentication/authorization checks in production**: Security bypass flags are prohibited in production branches.
8. **Never modify unrelated files outside the project**: Maintain strict isolation within the designated project directory.
9. **Keep production and development credentials separate**: Never reuse production API keys or DB connections in local development or test suites.
10. **Validate all external/untrusted inputs**: Use Zod runtime schemas on all API inputs, route params, and headers.
11. **Treat LLM output as untrusted**: Validate and sanitize all AI model outputs prior to storage or client delivery.
12. **Keep dependencies updated where practical**: Regularly audit packages and address security vulnerabilities.
13. **Run tests before committing significant changes**: Always run `npm run typecheck`, `npm run lint`, and `npm run test` before creating commits.
14. **Do not silently introduce unrelated features**: Maintain tight scope alignment with the current roadmap phase.

---

## 2. Standard Development Workflows

### Prerequisites
- Node.js >= 20.0.0 (or v24)
- npm >= 10.0.0

### Getting Started
```bash
# 1. Copy environment template
cp .env.example .env.local

# 2. Install dependencies
npm install

# 3. Start local development server
npm run dev
```

### Quality & Verification Commands
```bash
# Run strict TypeScript type check
npm run typecheck

# Run ESLint analysis
npm run lint

# Run automated test suite with Vitest
npm run test

# Build production bundle
npm run build
```

---

## 3. Directory Layout Conventions

```
codedoctor/
├── app/            # Next.js App Router (UI routes & API handlers)
├── components/     # Reusable UI & domain component primitives
├── config/         # System constants and Zod environment validation
├── docs/           # Architectural, database, and security documentation
├── lib/            # External service interfaces, validation schemas, security utilities
├── server/         # Core business logic, repositories, policies, and domain services
├── tests/          # Unit, integration, API, and security test suites
└── types/          # TypeScript domain models and interface contracts
```

---

## 4. Supabase Auth Configuration Guide

### 4.1 Required Environment Variables
Configure the following in `.env.local` for local development:
```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key # Server-only
```

### 4.2 Auth Provider Configuration in Supabase Dashboard
1. **Google OAuth**:
   - Enable Google provider under **Authentication -> Providers -> Google**.
   - Set Redirect URI in Google Cloud Console to: `https://<your-project>.supabase.co/auth/v1/callback`.
2. **Email Magic Link**:
   - Enable Email provider under **Authentication -> Providers -> Email**.
   - Enable "Confirm email" or "Enable Email OTP".
   - Add `http://localhost:3000/auth/callback` to **URL Configuration -> Redirect URLs**.
3. **Phone (SMS OTP)**:
   - Enable Phone provider under **Authentication -> Providers -> Phone** using Twilio or MessageBird.
