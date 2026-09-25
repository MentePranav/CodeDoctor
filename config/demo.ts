/**
 * CodeDoctor Demo Mode Configuration
 *
 * Provides deterministic demonstration settings, sample data, and safety guards
 * for local product exploration without external cloud dependencies.
 *
 * CRITICAL SAFETY INVARIANTS:
 * 1. Demo Mode is strictly disabled in production (NODE_ENV === "production").
 * 2. Simulated execution NEVER invokes host shells, child processes, or compiler binaries.
 * 3. Demo Mode never upgrades security verification levels.
 */

import type { AuthenticatedContext } from "@/types/auth";
import type { TopicConcept, TopicMastery, TopicPrerequisite } from "@/types/learning";

/**
 * Checks whether local Demo Mode is actively enabled.
 * Strictly returns false if NODE_ENV is 'production'.
 */
export function isDemoMode(): boolean {
  if (process.env.NODE_ENV === "production") {
    return false;
  }
  return (
    process.env.CODEDOCTOR_DEMO_MODE === "true" ||
    process.env.NEXT_PUBLIC_CODEDOCTOR_DEMO_MODE === "true"
  );
}

/**
 * Fixed deterministic user identity for local demonstration.
 */
export const DEMO_USER_ID = "00000000-0000-4000-a000-000000000001";

export const DEMO_STUDENT_CONTEXT: AuthenticatedContext = {
  userId: DEMO_USER_ID,
  email: "demo.student@codedoctor.local",
  displayName: "Demo Student",
  role: "student",
  provider: "demo",
};

/**
 * Core C programming topics catalog for demonstration.
 */
export const DEMO_TOPICS: TopicConcept[] = [
  {
    id: "variables",
    slug: "variables",
    name: "Variables & Data Types",
    description: "Declaration, initialization, primitive data types (int, float, char), and memory representation.",
    category: "fundamentals",
    prerequisites: [],
    difficultyLevel: "beginner",
  },
  {
    id: "conditions",
    slug: "conditions",
    name: "Conditional Logic",
    description: "Decision making using if, else if, else, and switch-case statements with relational operators.",
    category: "control_flow",
    prerequisites: ["variables"],
    difficultyLevel: "beginner",
  },
  {
    id: "loops",
    slug: "loops",
    name: "Loops & Iteration",
    description: "Repetitive execution structures using while, do-while, and for loops with loop invariants.",
    category: "control_flow",
    prerequisites: ["conditions"],
    difficultyLevel: "beginner",
  },
  {
    id: "functions",
    slug: "functions",
    name: "Functions & Scope",
    description: "Modular code organization, function prototypes, parameters, return values, and stack frames.",
    category: "fundamentals",
    prerequisites: ["variables"],
    difficultyLevel: "intermediate",
  },
  {
    id: "arrays",
    slug: "arrays",
    name: "Arrays & Indexing",
    description: "Contiguous memory collections, 0-based indexing, multidimensional arrays, and bounds safety.",
    category: "data_structures",
    prerequisites: ["loops"],
    difficultyLevel: "intermediate",
  },
  {
    id: "strings",
    slug: "strings",
    name: "Strings & Character Buffers",
    description: "Null-terminated character arrays, string manipulation functions, and null byte safety.",
    category: "data_structures",
    prerequisites: ["arrays"],
    difficultyLevel: "intermediate",
  },
  {
    id: "pointers",
    slug: "pointers",
    name: "Pointers & Memory Addresses",
    description: "Memory addresses, address-of operator (&), dereference operator (*), and pointer arithmetic.",
    category: "memory",
    prerequisites: ["functions"],
    difficultyLevel: "advanced",
  },
  {
    id: "memory",
    slug: "memory",
    name: "Dynamic Memory Management",
    description: "Heap allocation using malloc/calloc/realloc, deallocation with free, and memory leak prevention.",
    category: "memory",
    prerequisites: ["pointers"],
    difficultyLevel: "advanced",
  },
];

/**
 * Topic curriculum prerequisites graph.
 */
export const DEMO_PREREQUISITES: TopicPrerequisite[] = [
  { topicId: "conditions", prerequisiteId: "variables" },
  { topicId: "loops", prerequisiteId: "conditions" },
  { topicId: "functions", prerequisiteId: "variables" },
  { topicId: "arrays", prerequisiteId: "loops" },
  { topicId: "strings", prerequisiteId: "arrays" },
  { topicId: "pointers", prerequisiteId: "functions" },
  { topicId: "memory", prerequisiteId: "pointers" },
];

/**
 * Initial deterministic mastery scores for the Demo Student.
 */
export function getInitialDemoMastery(): TopicMastery[] {
  const now = new Date();
  return [
    {
      userId: DEMO_USER_ID,
      conceptId: "variables",
      masteryScore: 0.91,
      evidenceCount: 12,
      independentSuccessCount: 11,
      assistedSuccessCount: 1,
      failureCount: 0,
      solutionRevealCount: 0,
      confidenceLevel: "high",
      recentTrend: "improving",
      lastAssessedAt: now,
    },
    {
      userId: DEMO_USER_ID,
      conceptId: "conditions",
      masteryScore: 0.86,
      evidenceCount: 10,
      independentSuccessCount: 8,
      assistedSuccessCount: 2,
      failureCount: 0,
      solutionRevealCount: 0,
      confidenceLevel: "high",
      recentTrend: "stable",
      lastAssessedAt: now,
    },
    {
      userId: DEMO_USER_ID,
      conceptId: "loops",
      masteryScore: 0.92,
      evidenceCount: 15,
      independentSuccessCount: 14,
      assistedSuccessCount: 1,
      failureCount: 0,
      solutionRevealCount: 0,
      confidenceLevel: "high",
      recentTrend: "improving",
      lastAssessedAt: now,
    },
    {
      userId: DEMO_USER_ID,
      conceptId: "functions",
      masteryScore: 0.73,
      evidenceCount: 8,
      independentSuccessCount: 5,
      assistedSuccessCount: 3,
      failureCount: 1,
      solutionRevealCount: 0,
      confidenceLevel: "moderate",
      recentTrend: "stable",
      lastAssessedAt: now,
    },
    {
      userId: DEMO_USER_ID,
      conceptId: "arrays",
      masteryScore: 0.81,
      evidenceCount: 9,
      independentSuccessCount: 7,
      assistedSuccessCount: 2,
      failureCount: 1,
      solutionRevealCount: 0,
      confidenceLevel: "moderate",
      recentTrend: "improving",
      lastAssessedAt: now,
    },
    {
      userId: DEMO_USER_ID,
      conceptId: "strings",
      masteryScore: 0.64,
      evidenceCount: 7,
      independentSuccessCount: 4,
      assistedSuccessCount: 3,
      failureCount: 2,
      solutionRevealCount: 0,
      confidenceLevel: "moderate",
      recentTrend: "stable",
      lastAssessedAt: now,
    },
    {
      userId: DEMO_USER_ID,
      conceptId: "pointers",
      masteryScore: 0.43,
      evidenceCount: 5,
      independentSuccessCount: 1,
      assistedSuccessCount: 4,
      failureCount: 3,
      solutionRevealCount: 1,
      confidenceLevel: "moderate",
      recentTrend: "declining",
      lastAssessedAt: now,
    },
    {
      userId: DEMO_USER_ID,
      conceptId: "memory",
      masteryScore: 0.31,
      evidenceCount: 4,
      independentSuccessCount: 0,
      assistedSuccessCount: 4,
      failureCount: 3,
      solutionRevealCount: 1,
      confidenceLevel: "low",
      recentTrend: "declining",
      lastAssessedAt: now,
    },
  ];
}


/**
 * Pre-baked sample C codes for demonstration.
 */
export const DEMO_CODE_SAMPLES = {
  // Scenario F: Beginner broken scanf example
  BROKEN_SCANF: `#include <stdio.h>

int main() {
    int number;

    scanf("%d", number);

    printf("%d\\n", number);

    return 0;
}`,

  // Scenario A: Fixed scanf example
  FIXED_SCANF: `#include <stdio.h>

int main() {
    int number;

    scanf("%d", &number);

    printf("Received: %d\\n", number);

    return 0;
}`,

  // Scenario B: Syntax error example
  SYNTAX_ERROR: `#include <stdio.h>

int main() {
    printf("Hello, CodeDoctor!")
    return 0;
}`,

  // Scenario D: Infinite loop timeout example
  INFINITE_LOOP: `#include <stdio.h>

int main() {
    while (1) {
        // Unbounded loop
    }
    return 0;
}`,
};
