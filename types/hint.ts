/**
 * CodeDoctor Progressive Hint Domain Model
 *
 * Progressive hints are layered guidance:
 * - Level 1: Conceptual Socratic question
 * - Level 2: Directional clue / area of focus
 * - Level 3: Concrete structural hint without complete solution code
 */

export type HintLevel = 1 | 2 | 3 | 4 | 5;

export interface Hint {
  /** Unique primary identifier for this hint */
  id: string;
  /** Linked diagnosis ID */
  diagnosisId: string;
  /** Owner user ID (strictly isolated to owner) */
  userId: string;
  /** Progressive level of the hint */
  hintLevel: HintLevel;
  /** Socratic teaching or guidance text */
  hintText: string;
  /** Whether the user has unlocked/revealed this hint */
  isUnlocked?: boolean;
  /** Creation timestamp */
  createdAt: Date;
}

export interface ProgressiveHintState {
  diagnosisId: string;
  totalAvailableHints: number;
  currentUnlockedLevel: number;
  hints: Hint[];
}
