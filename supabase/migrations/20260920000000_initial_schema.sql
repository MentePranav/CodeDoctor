-- ==============================================================================
-- CodeDoctor — Initial Database Schema & Row Level Security (RLS) Migration
-- ==============================================================================
-- Migration: 20260920000000_initial_schema.sql
-- Description: Core tables, composite FK ownership constraints, and RLS policies
-- ==============================================================================

-- Enable UUID extension if not already available
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- 1. PUBLIC PROFILES TABLE
-- ==============================================================================
-- Mirrors Supabase Auth users (auth.users) with application-level profile data.
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name TEXT,
    avatar_url TEXT,
    role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'educator', 'admin')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for profile lookups
CREATE INDEX IF NOT EXISTS idx_profiles_id ON public.profiles(id);

-- Trigger to auto-update updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- Trigger to automatically create a public.profiles row when a new auth.users row is created
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, display_name, role)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
        COALESCE(NEW.raw_app_meta_data->>'role', 'student')
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- ==============================================================================
-- 2. PUBLIC TOPICS TABLE (Curriculum & Knowledge Graph Base)
-- ==============================================================================
-- Static / Public curriculum concepts for programming fundamentals.
CREATE TABLE IF NOT EXISTS public.topics (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'fundamentals',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed initial deterministic programming fundamentals topics
INSERT INTO public.topics (id, slug, name, description, category) VALUES
    ('variables', 'variables', 'Variables & Data Types', 'Primitive types, declarations, scoping, and value mutability.', 'fundamentals'),
    ('conditions', 'conditions', 'Conditionals & Branching', 'Boolean logic, if-else structures, and pattern matching.', 'fundamentals'),
    ('loops', 'loops', 'Loops & Iteration', 'For, while, and do-while iterative control structures and boundary conditions.', 'fundamentals'),
    ('functions', 'functions', 'Functions & Recursion', 'Parameters, return values, stack frames, and recursive base cases.', 'fundamentals'),
    ('arrays', 'arrays', 'Arrays & Indexing', 'Contiguous memory, 0-indexed bounds, dynamic sizing, and iteration.', 'data_structures'),
    ('strings', 'strings', 'String Manipulation', 'Character encoding, string immutability, slicing, and parsing.', 'data_structures'),
    ('pointers', 'pointers', 'Pointers & Memory Addresses', 'Pointer dereferencing, address-of semantics, and null safety.', 'systems'),
    ('memory', 'memory', 'Memory Allocation & Lifetimes', 'Stack vs heap, dynamic allocation, leaks, and automatic/manual reclamation.', 'systems')
ON CONFLICT (id) DO NOTHING;

-- ==============================================================================
-- 3. SUBMISSIONS TABLE
-- ==============================================================================
-- Represents student code submissions. Strictly owned by auth.users(id).
CREATE TABLE IF NOT EXISTS public.submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    language TEXT NOT NULL CHECK (language IN ('python', 'javascript', 'typescript', 'java', 'cpp', 'c', 'rust', 'go')),
    source_code TEXT NOT NULL CHECK (length(source_code) <= 65536),
    input TEXT NOT NULL DEFAULT '' CHECK (length(input) <= 32768),
    execution_status TEXT NOT NULL DEFAULT 'pending' CHECK (
        execution_status IN (
            'pending', 'queued', 'running', 'completed',
            'compile_error', 'runtime_error', 'time_limit_exceeded',
            'memory_limit_exceeded', 'system_error'
        )
    ),
    stdout TEXT,
    stderr TEXT,
    exit_code INTEGER,
    execution_duration_ms INTEGER CHECK (execution_duration_ms IS NULL OR execution_duration_ms >= 0),
    memory_used_bytes BIGINT CHECK (memory_used_bytes IS NULL OR memory_used_bytes >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- CRITICAL CONSTRAINT FOR COMPOSITE FOREIGN KEY INTEGRITY IN CHILD TABLES:
    CONSTRAINT uq_submissions_id_user_id UNIQUE (id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_submissions_user_created ON public.submissions(user_id, created_at DESC);

-- ==============================================================================
-- 4. DIAGNOSES TABLE
-- ==============================================================================
-- CodeDoctor AI diagnoses.
-- CRITICAL DATABASE DEFENSE: Composite Foreign Key (submission_id, user_id) ensures
-- that a diagnosis CANNOT reference a submission belonging to another user!
CREATE TABLE IF NOT EXISTS public.diagnoses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    bug_category TEXT NOT NULL CHECK (
        bug_category IN (
            'syntax_error', 'type_error', 'off_by_one', 'infinite_loop',
            'null_or_undefined_dereference', 'logic_flaw', 'concurrency_issue',
            'memory_leak', 'boundary_condition_failure', 'algorithmic_inefficiency',
            'unhandled_exception', 'misunderstood_api'
        )
    ),
    severity TEXT NOT NULL DEFAULT 'warning' CHECK (
        severity IN ('critical', 'warning', 'pedagogical_nudge', 'optimization')
    ),
    root_cause TEXT NOT NULL,
    concept TEXT NOT NULL,
    explanation TEXT NOT NULL,
    confidence FLOAT NOT NULL CHECK (confidence >= 0.0 AND confidence <= 1.0),
    health_report JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- COMPOSITE FOREIGN KEY (SAME-OWNER INTEGRITY ENFORCEMENT):
    CONSTRAINT fk_diagnoses_submission_same_owner
        FOREIGN KEY (submission_id, user_id)
        REFERENCES public.submissions(id, user_id)
        ON DELETE CASCADE,

    -- CONSTRAINT FOR COMPOSITE FK IN HINTS TABLE:
    CONSTRAINT uq_diagnoses_id_user_id UNIQUE (id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_diagnoses_user_created ON public.diagnoses(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_diagnoses_submission_id ON public.diagnoses(submission_id);

-- ==============================================================================
-- 5. HINTS TABLE
-- ==============================================================================
-- Progressive Socratic hints for diagnoses (Levels 1 to 5).
-- CRITICAL DATABASE DEFENSE: Composite Foreign Key (diagnosis_id, user_id) ensures
-- that a hint CANNOT reference a diagnosis belonging to another user!
CREATE TABLE IF NOT EXISTS public.hints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    diagnosis_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    hint_level INTEGER NOT NULL CHECK (hint_level >= 1 AND hint_level <= 5),
    hint_text TEXT NOT NULL,
    is_unlocked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- COMPOSITE FOREIGN KEY (SAME-OWNER INTEGRITY ENFORCEMENT):
    CONSTRAINT fk_hints_diagnosis_same_owner
        FOREIGN KEY (diagnosis_id, user_id)
        REFERENCES public.diagnoses(id, user_id)
        ON DELETE CASCADE,

    -- Ensure a diagnosis has at most one hint per level
    CONSTRAINT uq_hints_diagnosis_level UNIQUE (diagnosis_id, hint_level)
);

CREATE INDEX IF NOT EXISTS idx_hints_diagnosis_id ON public.hints(diagnosis_id);
CREATE INDEX IF NOT EXISTS idx_hints_user_id ON public.hints(user_id);

-- ==============================================================================
-- 6. TOPIC MASTERY TABLE
-- ==============================================================================
-- Student concept mastery persistence.
CREATE TABLE IF NOT EXISTS public.topic_mastery (
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    topic_id TEXT NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
    mastery_score FLOAT NOT NULL DEFAULT 0.0 CHECK (mastery_score >= 0.0 AND mastery_score <= 1.0),
    evidence_count INTEGER NOT NULL DEFAULT 0 CHECK (evidence_count >= 0),
    independent_success_count INTEGER NOT NULL DEFAULT 0 CHECK (independent_success_count >= 0),
    assisted_success_count INTEGER NOT NULL DEFAULT 0 CHECK (assisted_success_count >= 0),
    last_assessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (user_id, topic_id)
);

CREATE INDEX IF NOT EXISTS idx_topic_mastery_user ON public.topic_mastery(user_id);

CREATE TRIGGER set_topic_mastery_updated_at
    BEFORE UPDATE ON public.topic_mastery
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- 7. ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

-- Enable RLS on all user-owned tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diagnoses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topic_mastery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topics ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- 7.1 PROFILES POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "profiles_select_own"
    ON public.profiles
    FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "profiles_update_own"
    ON public.profiles
    FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_insert_own"
    ON public.profiles
    FOR INSERT
    WITH CHECK (auth.uid() = id);

-- ------------------------------------------------------------------------------
-- 7.2 TOPICS POLICIES (Public Curriculum - Read Only)
-- ------------------------------------------------------------------------------
CREATE POLICY "topics_select_all"
    ON public.topics
    FOR SELECT
    USING (true);

-- ------------------------------------------------------------------------------
-- 7.3 SUBMISSIONS POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "submissions_select_own"
    ON public.submissions
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "submissions_insert_own"
    ON public.submissions
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "submissions_update_own"
    ON public.submissions
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "submissions_delete_own"
    ON public.submissions
    FOR DELETE
    USING (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 7.4 DIAGNOSES POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "diagnoses_select_own"
    ON public.diagnoses
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "diagnoses_insert_own"
    ON public.diagnoses
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "diagnoses_update_own"
    ON public.diagnoses
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "diagnoses_delete_own"
    ON public.diagnoses
    FOR DELETE
    USING (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 7.5 HINTS POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "hints_select_own"
    ON public.hints
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "hints_insert_own"
    ON public.hints
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "hints_update_own"
    ON public.hints
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "hints_delete_own"
    ON public.hints
    FOR DELETE
    USING (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 7.6 TOPIC MASTERY POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "topic_mastery_select_own"
    ON public.topic_mastery
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "topic_mastery_insert_own"
    ON public.topic_mastery
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "topic_mastery_update_own"
    ON public.topic_mastery
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "topic_mastery_delete_own"
    ON public.topic_mastery
    FOR DELETE
    USING (auth.uid() = user_id);
