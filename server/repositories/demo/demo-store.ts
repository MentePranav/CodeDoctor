/**
 * CodeDoctor In-Memory Demo Store
 *
 * Provides isolated, in-memory state for local product demonstrations.
 *
 * CRITICAL SAFETY INVARIANTS:
 * 1. Used strictly when Demo Mode is enabled in non-production environments.
 * 2. Does not touch or modify production/Supabase databases.
 * 3. Supports clean in-memory resets without affecting persistent user data.
 */

import type { Submission } from "@/types/submission";
import type { Diagnosis } from "@/types/diagnosis";
import type { Hint } from "@/types/hint";
import type { TopicMastery, LearningEvent, TopicConcept, TopicPrerequisite } from "@/types/learning";
import type { User } from "@/types/auth";
import {
  DEMO_USER_ID,
  DEMO_TOPICS,
  DEMO_PREREQUISITES,
  getInitialDemoMastery,
} from "@/config/demo";

export class DemoStore {
  public submissions = new Map<string, Submission>();
  public diagnoses = new Map<string, Diagnosis>();
  public hints = new Map<string, Hint>();
  public mastery = new Map<string, TopicMastery>();
  public learningEvents: LearningEvent[] = [];
  public users = new Map<string, User>();
  public topics: TopicConcept[] = [...DEMO_TOPICS];
  public prerequisites: TopicPrerequisite[] = [...DEMO_PREREQUISITES];

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.submissions.clear();
    this.diagnoses.clear();
    this.hints.clear();
    this.mastery.clear();
    this.learningEvents = [];
    this.users.clear();

    // Initialize Demo Student User
    const now = new Date();
    const demoUser: User = {
      id: DEMO_USER_ID,
      email: "demo.student@codedoctor.local",
      phone: null,
      authProvider: "email",
      role: "student",
      displayName: "Demo Student",
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(DEMO_USER_ID, demoUser);

    // Initialize Seeded Mastery
    const initialMastery = getInitialDemoMastery();
    for (const m of initialMastery) {
      this.mastery.set(`${m.userId}:${m.conceptId}`, { ...m });
    }

    // Refresh topics catalog
    this.topics = [...DEMO_TOPICS];
    this.prerequisites = [...DEMO_PREREQUISITES];
  }
}

// Global in-memory singleton for the local node process
const globalForDemo = globalThis as unknown as { __codedoctor_demo_store__?: DemoStore };

export const demoStore: DemoStore =
  globalForDemo.__codedoctor_demo_store__ ?? (globalForDemo.__codedoctor_demo_store__ = new DemoStore());

export function resetDemoStore(): void {
  demoStore.reset();
}
