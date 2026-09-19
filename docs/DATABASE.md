# CodeDoctor — Database Architecture, Schema & Row Level Security (RLS)

## 1. Database Philosophy & Platform

CodeDoctor uses **PostgreSQL** hosted via **Supabase**. The database layer is structured around strong relational integrity, strict foreign key constraints, composite foreign keys for same-owner validation, and database-kernel-enforced **Row Level Security (RLS)**.

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "has_profile"
    AUTH_USERS ||--o{ SUBMISSIONS : "submits"
    AUTH_USERS ||--o{ TOPIC_MASTERY : "achieves"
    TOPICS ||--o{ TOPIC_MASTERY : "evaluates"
    SUBMISSIONS ||--o| DIAGNOSES : "analyzed_by (composite FK: submission_id, user_id)"
    DIAGNOSES ||--o{ HINTS : "provides (composite FK: diagnosis_id, user_id)"

    AUTH_USERS {
        uuid id PK
        string email
        timestamp created_at
    }

    PROFILES {
        uuid id PK,FK "REFERENCES auth.users(id)"
        string display_name
        string avatar_url
        string role "CHECK (role IN ('student', 'educator', 'admin'))"
        timestamp created_at
        timestamp updated_at
    }

    TOPICS {
        string id PK "e.g. 'loops', 'arrays'"
        string slug UK
        string name
        string description
        string category
        timestamp created_at
    }

    SUBMISSIONS {
        uuid id PK
        uuid user_id FK "REFERENCES auth.users(id)"
        string language "CHECK in ('python', 'javascript', ...)"
        text source_code "CHECK length <= 65536"
        text input "CHECK length <= 32768"
        string execution_status
        text stdout
        text stderr
        int exit_code
        int execution_duration_ms
        bigint memory_used_bytes
        timestamp created_at
        constraint uq_submissions_id_user_id UK "(id, user_id)"
    }

    DIAGNOSES {
        uuid id PK
        uuid submission_id FK
        uuid user_id FK "REFERENCES auth.users(id)"
        string bug_category
        string severity
        text root_cause
        string concept
        text explanation
        float confidence "CHECK 0.0 <= confidence <= 1.0"
        jsonb health_report
        timestamp created_at
        constraint fk_diagnoses_submission_same_owner FK "(submission_id, user_id) -> submissions(id, user_id)"
        constraint uq_diagnoses_id_user_id UK "(id, user_id)"
    }

    HINTS {
        uuid id PK
        uuid diagnosis_id FK
        uuid user_id FK "REFERENCES auth.users(id)"
        int hint_level "CHECK 1 <= hint_level <= 5"
        text hint_text
        boolean is_unlocked
        timestamp created_at
        constraint fk_hints_diagnosis_same_owner FK "(diagnosis_id, user_id) -> diagnoses(id, user_id)"
        constraint uq_hints_diagnosis_level UK "(diagnosis_id, hint_level)"
    }

    TOPIC_MASTERY {
        uuid user_id PK,FK "REFERENCES auth.users(id)"
        string topic_id PK,FK "REFERENCES public.topics(id)"
        float mastery_score "CHECK 0.0 <= mastery_score <= 1.0"
        int evidence_count
        int independent_success_count
        int assisted_success_count
        timestamp last_assessed_at
        timestamp created_at
        timestamp updated_at
    }
```

---

## 3. Implemented Database Schema & Tables

### 3.1 `public.profiles`
- **Purpose**: Application profile associated with a Supabase Auth user.
- **Columns**: `id` (UUID PK, FK -> `auth.users`), `display_name` (TEXT), `avatar_url` (TEXT), `role` (TEXT), `created_at` (TIMESTAMPTZ), `updated_at` (TIMESTAMPTZ).
- **Triggers**:
  - `set_profiles_updated_at`: Automatically updates `updated_at` on row mutation.
  - `on_auth_user_created`: Automatically creates a `public.profiles` entry when a new user signs up in `auth.users`.
- **RLS Policies**:
  - `SELECT`: `auth.uid() = id`
  - `UPDATE`: `auth.uid() = id` (WITH CHECK `auth.uid() = id`)
  - `INSERT`: `auth.uid() = id` (WITH CHECK `auth.uid() = id`)

### 3.2 `public.topics` (Curriculum Fundamentals)
- **Purpose**: Curated computer science knowledge topics and concept taxonomy.
- **Columns**: `id` (TEXT PK), `slug` (TEXT UNIQUE), `name` (TEXT), `description` (TEXT), `category` (TEXT), `created_at` (TIMESTAMPTZ).
- **Initial Seed Data**:
  - `variables`: Variables & Data Types
  - `conditions`: Conditionals & Branching
  - `loops`: Loops & Iteration
  - `functions`: Functions & Recursion
  - `arrays`: Arrays & Indexing
  - `strings`: String Manipulation
  - `pointers`: Pointers & Memory Addresses
  - `memory`: Memory Allocation & Lifetimes
- **RLS Policies**:
  - `SELECT`: `true` (Public curriculum read access)

### 3.3 `public.submissions`
- **Purpose**: Code execution submissions belonging to authenticated students.
- **Columns**: `id` (UUID PK), `user_id` (UUID FK -> `auth.users`), `language` (TEXT CHECK), `source_code` (TEXT CHECK <= 64KB), `input` (TEXT CHECK <= 32KB), `execution_status` (TEXT CHECK), `stdout` (TEXT), `stderr` (TEXT), `exit_code` (INTEGER), `execution_duration_ms` (INTEGER), `memory_used_bytes` (BIGINT), `created_at` (TIMESTAMPTZ).
- **Integrity Constraint**: `UNIQUE (id, user_id)` allows composite foreign key references from child tables.
- **RLS Policies**:
  - `SELECT`: `auth.uid() = user_id`
  - `INSERT`: `WITH CHECK (auth.uid() = user_id)`
  - `UPDATE`: `auth.uid() = user_id` (WITH CHECK `auth.uid() = user_id`)
  - `DELETE`: `auth.uid() = user_id`

### 3.4 `public.diagnoses`
- **Purpose**: CodeDoctor pedagogical analyses and root-cause explanations.
- **Columns**: `id` (UUID PK), `submission_id` (UUID), `user_id` (UUID FK -> `auth.users`), `bug_category` (TEXT CHECK), `severity` (TEXT CHECK), `root_cause` (TEXT), `concept` (TEXT), `explanation` (TEXT), `confidence` (FLOAT CHECK 0..1), `health_report` (JSONB), `created_at` (TIMESTAMPTZ).
- **Same-Owner Composite FK**:
  ```sql
  CONSTRAINT fk_diagnoses_submission_same_owner
      FOREIGN KEY (submission_id, user_id)
      REFERENCES public.submissions(id, user_id)
      ON DELETE CASCADE
  ```
  *Guarantee*: User B cannot attach a diagnosis to User A's submission.
- **RLS Policies**:
  - `SELECT`, `INSERT`, `UPDATE`, `DELETE`: Scoped to `auth.uid() = user_id`.

### 3.5 `public.hints`
- **Purpose**: Progressive Socratic hints (Levels 1 to 5).
- **Columns**: `id` (UUID PK), `diagnosis_id` (UUID), `user_id` (UUID FK -> `auth.users`), `hint_level` (INT CHECK 1..5), `hint_text` (TEXT), `is_unlocked` (BOOLEAN), `created_at` (TIMESTAMPTZ).
- **Same-Owner Composite FK**:
  ```sql
  CONSTRAINT fk_hints_diagnosis_same_owner
      FOREIGN KEY (diagnosis_id, user_id)
      REFERENCES public.diagnoses(id, user_id)
      ON DELETE CASCADE
  ```
  *Guarantee*: User B cannot attach hints to User A's diagnosis.
- **Unique Constraint**: `UNIQUE (diagnosis_id, hint_level)` prevents duplicate hints for the same level.
- **RLS Policies**:
  - `SELECT`, `INSERT`, `UPDATE`, `DELETE`: Scoped to `auth.uid() = user_id`.

### 3.6 `public.topic_mastery`
- **Purpose**: Student concept mastery telemetry.
- **Composite Primary Key**: `(user_id, topic_id)`
- **Columns**: `user_id` (UUID FK -> `auth.users`), `topic_id` (TEXT FK -> `topics`), `mastery_score` (FLOAT CHECK 0..1), `evidence_count` (INT >= 0), `independent_success_count` (INT >= 0), `assisted_success_count` (INT >= 0), `last_assessed_at` (TIMESTAMPTZ), `created_at` (TIMESTAMPTZ), `updated_at` (TIMESTAMPTZ).
- **RLS Policies**:
  - `SELECT`, `INSERT`, `UPDATE`, `DELETE`: Scoped to `auth.uid() = user_id`.

---

## 4. Performance Indexes

```sql
CREATE INDEX idx_profiles_id ON public.profiles(id);
CREATE INDEX idx_submissions_user_created ON public.submissions(user_id, created_at DESC);
CREATE INDEX idx_diagnoses_user_created ON public.diagnoses(user_id, created_at DESC);
CREATE INDEX idx_diagnoses_submission_id ON public.diagnoses(submission_id);
CREATE INDEX idx_hints_diagnosis_id ON public.hints(diagnosis_id);
CREATE INDEX idx_hints_user_id ON public.hints(user_id);
CREATE INDEX idx_topic_mastery_user ON public.topic_mastery(user_id);
```

---

## 5. Migration Instructions

1. **Local Supabase Setup**:
   ```bash
   # Install Supabase CLI
   npm install -g supabase

   # Initialize and start local Supabase instance
   supabase start

   # Apply migrations
   supabase db reset
   ```

2. **Linking Remote Project**:
   ```bash
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```

3. **Verifying Schema**:
   Run the automated test suite:
   ```bash
   npm run test
   ```
