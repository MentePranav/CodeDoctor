/**
 * CodeDoctor Progressive Hint Domain Model
 *
 * Progressive hints follow a 4-level pedagogical hierarchy:
 * - Level 1: NUDGE (Small Socratic question / nudge)
 * - Level 2: CONCEPT (Foundational rule / concept reminder)
 * - Level 3: GUIDANCE (Stronger structural guidance / targeted operator or syntax)
 * - Level 4: NEAR_SOLUTION (Almost solution / exact area to modify without full giveaway)
 *
 * Solution Reveal is an explicit, separate pedagogical action that is never
 * automatically unlocked.
 */

export type ProgressiveHintLevel = 1 | 2 | 3 | 4;

export type HintLevel = 1 | 2 | 3 | 4 | 5;

export type HintLevelName = "NUDGE" | "CONCEPT" | "GUIDANCE" | "NEAR_SOLUTION";

export const HINT_LEVEL_NAMES: Record<ProgressiveHintLevel, HintLevelName> = {
  1: "NUDGE",
  2: "CONCEPT",
  3: "GUIDANCE",
  4: "NEAR_SOLUTION",
};

export const HINT_LEVEL_DESCRIPTIONS: Record<ProgressiveHintLevel, string> = {
  1: "Small Nudge — A gentle question to get you thinking.",
  2: "Concept Reminder — A refresher on the underlying rule.",
  3: "Stronger Guidance — Specific direction on how to approach the fix.",
  4: "Near Solution — Very close to the answer without giving it away.",
};

export interface Hint {
  /** Unique primary identifier for this hint */
  id: string;
  /** Linked diagnosis ID */
  diagnosisId: string;
  /** Owner user ID (strictly isolated to owner) */
  userId: string;
  /** Progressive level of the hint (1 to 4 for hints, 5 for solution reveal in DB) */
  hintLevel: HintLevel;
  /** Socratic teaching or guidance text */
  hintText: string;
  /** Foundational concept related to this hint */
  concept?: string;
  /** Whether the user has unlocked/revealed this hint */
  isUnlocked?: boolean;
  /** Creation timestamp */
  createdAt: Date;
}

export interface SolutionReveal {
  /** Unique identifier for the solution record */
  id: string;
  /** Linked diagnosis ID */
  diagnosisId: string;
  /** Owner user ID */
  userId: string;
  /** Complete solution source code fix */
  solutionCode: string;
  /** Clear explanation of the complete solution */
  explanation: string;
  /** Concept addressed */
  concept?: string;
  /** Timestamp when solution was revealed */
  createdAt: Date;
}

export interface ProgressiveHintState {
  diagnosisId: string;
  unlockedLevels: ProgressiveHintLevel[];
  currentMaxLevel: number;
  hints: Hint[];
  solutionRevealed: boolean;
  solution?: SolutionReveal | null;
}

