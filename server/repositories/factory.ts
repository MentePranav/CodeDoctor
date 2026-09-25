/**
 * CodeDoctor Repository Factory
 *
 * Resolves repository instances depending on environment mode.
 *
 * In local Demo Mode (development only): returns in-memory demo repositories.
 * In standard/production mode: returns Supabase repositories bound to verified sessions.
 */

import { isDemoMode } from "@/config/demo";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import type { ISubmissionRepository } from "./submission.repository";
import type { IDiagnosisRepository } from "./diagnosis.repository";
import type { IHintRepository } from "./hint.repository";
import type { IMasteryRepository } from "./mastery.repository";
import type { ILearningEventRepository } from "./learning-event.repository";
import type { ITopicRepository } from "./topic.repository";
import type { IUserRepository } from "./user.repository";

import {
  SupabaseSubmissionRepository,
  SupabaseDiagnosisRepository,
  SupabaseHintRepository,
  SupabaseMasteryRepository,
  SupabaseLearningEventRepository,
  SupabaseTopicRepository,
  SupabaseUserRepository,
} from "./supabase";

import {
  DemoSubmissionRepository,
  DemoDiagnosisRepository,
  DemoHintRepository,
  DemoMasteryRepository,
  DemoLearningEventRepository,
  DemoTopicRepository,
  DemoUserRepository,
} from "./demo";

export interface Repositories {
  submissionRepo: ISubmissionRepository;
  diagnosisRepo: IDiagnosisRepository;
  hintRepo: IHintRepository;
  masteryRepo: IMasteryRepository;
  learningEventRepo: ILearningEventRepository;
  topicRepo: ITopicRepository;
  userRepo: IUserRepository;
}

export async function getRepositories(): Promise<Repositories> {
  if (isDemoMode()) {
    return {
      submissionRepo: new DemoSubmissionRepository(),
      diagnosisRepo: new DemoDiagnosisRepository(),
      hintRepo: new DemoHintRepository(),
      masteryRepo: new DemoMasteryRepository(),
      learningEventRepo: new DemoLearningEventRepository(),
      topicRepo: new DemoTopicRepository(),
      userRepo: new DemoUserRepository(),
    };
  }

  const supabase = await createSupabaseServerClient();
  return {
    submissionRepo: new SupabaseSubmissionRepository(supabase),
    diagnosisRepo: new SupabaseDiagnosisRepository(supabase),
    hintRepo: new SupabaseHintRepository(supabase),
    masteryRepo: new SupabaseMasteryRepository(supabase),
    learningEventRepo: new SupabaseLearningEventRepository(supabase),
    topicRepo: new SupabaseTopicRepository(supabase),
    userRepo: new SupabaseUserRepository(supabase),
  };
}
