-- ==============================================================================
-- CodeDoctor — Topic Prerequisites & Learning Events Migration
-- ==============================================================================
-- Migration: 20260920000001_topic_prerequisites_and_learning_events.sql
-- Description: Creates topic_prerequisites DAG, learning_events audit table,
--              and enhances topic_mastery with confidence and trend fields.
-- ==============================================================================

-- ==============================================================================
-- 1. TOPIC PREREQUISITES TABLE
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.topic_prerequisites (
    topic_id TEXT NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
    prerequisite_id TEXT NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (topic_id, prerequisite_id)
);

CREATE INDEX IF NOT EXISTS idx_topic_prereq_topic ON public.topic_prerequisites(topic_id);
CREATE INDEX IF NOT EXISTS idx_topic_prereq_prereq ON public.topic_prerequisites(prerequisite_id);

-- Seed initial prerequisite relationships for fundamentals curriculum
INSERT INTO public.topic_prerequisites (topic_id, prerequisite_id) VALUES
    ('conditions', 'variables'),
    ('loops', 'conditions'),
    ('functions', 'loops'),
    ('arrays', 'loops'),
    ('strings', 'arrays'),
    ('pointers', 'variables'),
    ('memory', 'pointers')
ON CONFLICT (topic_id, prerequisite_id) DO NOTHING;

-- ==============================================================================
-- 2. LEARNING EVENTS TABLE
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.learning_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    topic_id TEXT NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
    submission_id UUID,
    diagnosis_id UUID,
    event_type TEXT NOT NULL CHECK (
        event_type IN (
            'ATTEMPT',
            'INDEPENDENT_SUCCESS',
            'ASSISTED_SUCCESS',
            'SOLUTION_REVEALED_SUCCESS',
            'FAILURE',
            'HINT_REQUEST',
            'SOLUTION_REVEAL'
        )
    ),
    hint_level INTEGER CHECK (hint_level IS NULL OR (hint_level >= 1 AND hint_level <= 5)),
    metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_learning_events_user_topic ON public.learning_events(user_id, topic_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_learning_events_user_created ON public.learning_events(user_id, created_at DESC);

-- ==============================================================================
-- 3. ENHANCE TOPIC MASTERY TABLE
-- ==============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'topic_mastery' 
        AND column_name = 'failure_count'
    ) THEN
        ALTER TABLE public.topic_mastery ADD COLUMN failure_count INTEGER NOT NULL DEFAULT 0 CHECK (failure_count >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'topic_mastery' 
        AND column_name = 'solution_reveal_count'
    ) THEN
        ALTER TABLE public.topic_mastery ADD COLUMN solution_reveal_count INTEGER NOT NULL DEFAULT 0 CHECK (solution_reveal_count >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'topic_mastery' 
        AND column_name = 'confidence_level'
    ) THEN
        ALTER TABLE public.topic_mastery ADD COLUMN confidence_level TEXT NOT NULL DEFAULT 'low' CHECK (confidence_level IN ('low', 'moderate', 'high'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'topic_mastery' 
        AND column_name = 'recent_trend'
    ) THEN
        ALTER TABLE public.topic_mastery ADD COLUMN recent_trend TEXT NOT NULL DEFAULT 'insufficient_data' CHECK (recent_trend IN ('improving', 'stable', 'declining', 'insufficient_data'));
    END IF;
END $$;

-- ==============================================================================
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================
ALTER TABLE public.topic_prerequisites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_events ENABLE ROW LEVEL SECURITY;

-- 4.1 TOPIC PREREQUISITES (Public curriculum - Read Only)
CREATE POLICY "topic_prerequisites_select_all"
    ON public.topic_prerequisites
    FOR SELECT
    USING (true);

-- 4.2 LEARNING EVENTS (Owner-isolated)
CREATE POLICY "learning_events_select_own"
    ON public.learning_events
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "learning_events_insert_own"
    ON public.learning_events
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "learning_events_delete_own"
    ON public.learning_events
    FOR DELETE
    USING (auth.uid() = user_id);
