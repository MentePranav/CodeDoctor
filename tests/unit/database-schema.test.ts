import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

describe("Database Schema & Migration Validation (20260920000000_initial_schema.sql)", () => {
  const migrationPath = path.resolve(
    __dirname,
    "../../supabase/migrations/20260920000000_initial_schema.sql"
  );
  const sqlContent = fs.readFileSync(migrationPath, "utf-8");

  it("defines all required core database tables", () => {
    expect(sqlContent).toContain("CREATE TABLE IF NOT EXISTS public.profiles");
    expect(sqlContent).toContain("CREATE TABLE IF NOT EXISTS public.topics");
    expect(sqlContent).toContain("CREATE TABLE IF NOT EXISTS public.submissions");
    expect(sqlContent).toContain("CREATE TABLE IF NOT EXISTS public.diagnoses");
    expect(sqlContent).toContain("CREATE TABLE IF NOT EXISTS public.hints");
    expect(sqlContent).toContain("CREATE TABLE IF NOT EXISTS public.topic_mastery");
  });

  it("enforces composite foreign key same-owner integrity across child tables", () => {
    // Submissions must have composite unique (id, user_id)
    expect(sqlContent).toContain("CONSTRAINT uq_submissions_id_user_id UNIQUE (id, user_id)");

    // Diagnoses must reference submissions(id, user_id)
    expect(sqlContent).toContain("CONSTRAINT fk_diagnoses_submission_same_owner");
    expect(sqlContent).toContain(
      "FOREIGN KEY (submission_id, user_id)\n        REFERENCES public.submissions(id, user_id)"
    );

    // Diagnoses must have composite unique (id, user_id)
    expect(sqlContent).toContain("CONSTRAINT uq_diagnoses_id_user_id UNIQUE (id, user_id)");

    // Hints must reference diagnoses(id, user_id)
    expect(sqlContent).toContain("CONSTRAINT fk_hints_diagnosis_same_owner");
    expect(sqlContent).toContain(
      "FOREIGN KEY (diagnosis_id, user_id)\n        REFERENCES public.diagnoses(id, user_id)"
    );
  });

  it("enforces Row Level Security (RLS) on all user-owned tables and topics", () => {
    expect(sqlContent).toContain("ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;");
    expect(sqlContent).toContain("ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;");
    expect(sqlContent).toContain("ALTER TABLE public.diagnoses ENABLE ROW LEVEL SECURITY;");
    expect(sqlContent).toContain("ALTER TABLE public.hints ENABLE ROW LEVEL SECURITY;");
    expect(sqlContent).toContain("ALTER TABLE public.topic_mastery ENABLE ROW LEVEL SECURITY;");
    expect(sqlContent).toContain("ALTER TABLE public.topics ENABLE ROW LEVEL SECURITY;");
  });

  it("defines RLS policies strictly using auth.uid()", () => {
    // Profiles
    expect(sqlContent).toContain("CREATE POLICY \"profiles_select_own\"");
    expect(sqlContent).toContain("USING (auth.uid() = id)");

    // Submissions
    expect(sqlContent).toContain("CREATE POLICY \"submissions_select_own\"");
    expect(sqlContent).toContain("CREATE POLICY \"submissions_insert_own\"");
    expect(sqlContent).toContain("CREATE POLICY \"submissions_update_own\"");
    expect(sqlContent).toContain("CREATE POLICY \"submissions_delete_own\"");

    // Diagnoses
    expect(sqlContent).toContain("CREATE POLICY \"diagnoses_select_own\"");
    expect(sqlContent).toContain("CREATE POLICY \"diagnoses_insert_own\"");
    expect(sqlContent).toContain("CREATE POLICY \"diagnoses_update_own\"");
    expect(sqlContent).toContain("CREATE POLICY \"diagnoses_delete_own\"");

    // Hints
    expect(sqlContent).toContain("CREATE POLICY \"hints_select_own\"");
    expect(sqlContent).toContain("CREATE POLICY \"hints_insert_own\"");
    expect(sqlContent).toContain("CREATE POLICY \"hints_update_own\"");
    expect(sqlContent).toContain("CREATE POLICY \"hints_delete_own\"");

    // Topic Mastery
    expect(sqlContent).toContain("CREATE POLICY \"topic_mastery_select_own\"");
    expect(sqlContent).toContain("CREATE POLICY \"topic_mastery_insert_own\"");
    expect(sqlContent).toContain("CREATE POLICY \"topic_mastery_update_own\"");
  });

  it("defines public read-only policy for topics curriculum", () => {
    expect(sqlContent).toContain("CREATE POLICY \"topics_select_all\"");
    expect(sqlContent).toContain("ON public.topics\n    FOR SELECT\n    USING (true)");
  });

  it("includes deterministic curriculum seed topics", () => {
    expect(sqlContent).toContain("INSERT INTO public.topics");
    expect(sqlContent).toContain("'variables'");
    expect(sqlContent).toContain("'conditions'");
    expect(sqlContent).toContain("'loops'");
    expect(sqlContent).toContain("'functions'");
    expect(sqlContent).toContain("'arrays'");
    expect(sqlContent).toContain("'strings'");
    expect(sqlContent).toContain("'pointers'");
    expect(sqlContent).toContain("'memory'");
  });
});
