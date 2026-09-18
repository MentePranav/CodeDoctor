# CodeDoctor

> **An AI that doesn't just fix your code. It diagnoses why you're stuck and teaches you how to fix it yourself.**

CodeDoctor is a full-stack, AI-powered debugging and computer-science learning platform built with Next.js, React, TypeScript, and Tailwind CSS.

---

## 🚀 Phase 1: Project Foundation & Architecture

Phase 1 establishes the clean multi-tier foundation, domain types, runtime validation, authorization policies, health check, and security boundaries.

### Architectural Highlights
- **Multi-Tier Boundary Isolation**: Strict separation across UI presentation, server API logic, domain services, abstract repositories, and untrusted boundaries (AI & Sandbox Execution).
- **Anti-IDOR & User Isolation**: Client-provided user IDs are discarded at the policy boundary. Identity is derived strictly from verified server-side sessions.
- **Untrusted AI Defense**: Raw AI outputs are parsed and validated through Zod runtime schemas before persistence.
- **Quarantined Code Execution Design**: User-submitted code is isolated from the Next.js web application process.

---

## 🛠️ Tech Stack

- **Framework**: Next.js 15 (App Router, React 19)
- **Language**: TypeScript (Strict Mode)
- **Styling**: Tailwind CSS
- **Validation**: Zod
- **Testing**: Vitest
- **Target Platform**: Supabase (PostgreSQL with RLS)

---

## 📁 Repository Structure

```
codedoctor/
├── app/                  # Next.js App Router (UI routes & API handlers)
├── components/           # UI primitives & component placeholders
├── config/               # System limits & Zod environment validation
├── docs/                 # System, database, security, and dev documentation
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── SECURITY.md
│   └── DEVELOPMENT.md
├── lib/                  # External service boundaries, validation schemas, security
├── server/               # Business logic, repositories, policies, and domain services
├── tests/                # Unit, integration, API, and security test suites
└── types/                # TypeScript domain models and interface contracts
```

---

## 🧪 Verification Commands

```bash
# Typecheck
npm run typecheck

# Lint
npm run lint

# Automated test suite
npm run test

# Production build
npm run build
```
