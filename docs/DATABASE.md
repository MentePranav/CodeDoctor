# CodeDoctor — Database Architecture & Relational Schema Design

## 1. Database Philosophy & Platform

CodeDoctor uses **PostgreSQL** hosted via **Supabase**. The database layer is structured around strong relational integrity, strict foreign key constraints, foreign key indexing, and deep **Row Level Security (RLS)**.

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ SUBMISSIONS : "submits"
    USERS ||--o{ TOPIC_MASTERY : "achieves"
    USERS ||--o{ CODE_SESSIONS : "owns"
    SUBMISSIONS ||--o| DIAGNOSES : "analyzed_by"
    DIAGNOSES ||--o{ HINTS : "provides"
    TOPICS ||--o{ CONCEPTS : "categorizes"
    CONCEPTS ||--o{ TOPIC_MASTERY : "evaluated_in"
    CONCEPTS ||--o{ CONCEPT_PREREQUISITES : "requires"

    USERS {
        uuid id PK
        string email
        string phone
        string auth_provider
        string role
        timestamp created_at
        timestamp updated_at
    }

    SUBMISSIONS {
        uuid id PK
        uuid user_id FK
        string language
        text source_code
        text input
        string execution_status
        text stdout
        text stderr
        int exit_code
        int execution_duration_ms
        int memory_usage_kb
        timestamp created_at
    }

    DIAGNOSES {
        uuid id PK
        uuid submission_id FK
        uuid user_id FK
        string bug_category
        string severity
        text root_cause
        string underlying_concept
        text explanation
        float confidence
        jsonb health_report
        timestamp created_at
    }

    HINTS {
        uuid id PK
        uuid diagnosis_id FK
        uuid user_id FK
        int hint_level
        text hint_text
        boolean is_unlocked
        timestamp created_at
    }

    TOPIC_MASTERY {
        uuid user_id FK
        string concept_id FK
        float mastery_score
        int evidence_count
        int independent_success_count
        int assisted_success_count
        timestamp last_assessed_at
    }
```

---

## 3. Core Planned Entities (Phase 1 Baseline)

### 3.1 `users`
- **Purpose**: Represents registered student, educator, or administrator accounts.
- **Ownership**: Managed via Supabase Auth (`auth.users.id`). Application table mirrors the identity.
- **Security Considerations**:
  - Passwords are NEVER stored in the application database; Supabase Auth manages hashing/salting.
  - User can only read and modify their own record.

### 3.2 `submissions`
- **Purpose**: Records every execution run initiated by a student in the editor.
- **Ownership**: **Strict single-user ownership** (`user_id`). A submission belongs to exactly one authenticated user.
- **Key Relationships**:
  - `user_id` -> `users(id)` ON DELETE CASCADE
- **Security Considerations**:
  - Source code and outputs may contain sensitive student coursework.
  - Submissions must never be exposed across users.
  - Indexed by `(user_id, created_at DESC)`.

### 3.3 `diagnoses`
- **Purpose**: Persists pedagogical root-cause explanations and health metrics generated when the CodeDoctor toggle is active.
- **Ownership**: Strictly bound to both the submission and the authenticated `user_id`.
- **Key Relationships**:
  - `submission_id` -> `submissions(id)` ON DELETE CASCADE
  - `user_id` -> `users(id)` ON DELETE CASCADE
- **Security Considerations**:
  - Diagnoses must match `submission.user_id === user_id`.

### 3.4 `hints`
- **Purpose**: Stores progressive Socratic hints (Levels 1 to 5) generated for a specific diagnosis.
- **Ownership**: Owned by the student who requested the diagnosis (`user_id`).
- **Key Relationships**:
  - `diagnosis_id` -> `diagnoses(id)` ON DELETE CASCADE
  - `user_id` -> `users(id)` ON DELETE CASCADE
- **Security Considerations**:
  - Hint unlocking state is tracked per user; users cannot reveal hints for other students' submissions.

### 3.5 `topic_mastery`
- **Purpose**: Stores real-time adaptive knowledge metrics per concept for each student.
- **Composite Primary Key**: `(user_id, concept_id)`
- **Security Considerations**:
  - Mastery scores directly power personalized learning paths and recommendations.
  - Only server-side scoring services may mutate mastery records.

---

## 4. Planned Future Entities (Roadmap)

1. **`concepts` & `concept_prerequisites`**: Curated computer science knowledge graph (e.g. recursion, dynamic programming, pointer safety, off-by-one errors) and prerequisite dependencies.
2. **`learning_paths`**: Dynamically sequenced modules tailored to student learning velocity.
3. **`code_sessions`**: Real-time editor workspace snapshots for multi-file projects.
4. **`progress_events`**: Granular telemetry of student milestones and streak achievements.
5. **`security_audit_logs`**: Immutable security logs tracking permission checks, rate limit trips, and authorization anomalies.

---

## 5. PostgreSQL Row Level Security (RLS) Strategy

In Supabase / PostgreSQL, Row Level Security guarantees that even if an application query omits a `WHERE user_id = ...` clause, the database kernel will enforce access restrictions based on the authenticated JWT:

```sql
-- Enable RLS on all user-owned tables
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE diagnoses ENABLE ROW LEVEL SECURITY;
ALTER TABLE hints ENABLE ROW LEVEL SECURITY;
ALTER TABLE topic_mastery ENABLE ROW LEVEL SECURITY;

-- Submissions Policy: Users can only read/write their own submissions
CREATE POLICY "Users access own submissions"
ON submissions
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Diagnoses Policy: Users can only access diagnoses for their submissions
CREATE POLICY "Users access own diagnoses"
ON diagnoses
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Topic Mastery Policy: Users read own mastery; mutations restricted to server role
CREATE POLICY "Users read own mastery"
ON topic_mastery
FOR SELECT
USING (auth.uid() = user_id);
```
