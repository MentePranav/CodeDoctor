/**
 * CodeDoctor "Teach Me This" Domain Model
 *
 * Provides focused, beginner-friendly explanations of user-selected code fragments.
 * Designed to explain "What does this code mean?" and "Why does it work this way?"
 * without acting as a general chatbot or solution generator.
 */

import type { SupportedLanguage } from "./submission";

export type TeachDetailLevel = "concise" | "deep";

export interface TeachRequestDTO {
  /** Target submission ID for ownership verification */
  submissionId: string;
  /** Programming language of the code */
  language: SupportedLanguage;
  /** Highlighted code snippet to explain (max 2,000 characters) */
  selectedCode: string;
  /** Character index where selection starts in full source */
  selectionStart: number;
  /** Character index where selection ends in full source */
  selectionEnd: number;
  /** Optional surrounding contextual code (max 4,000 characters) */
  surroundingCode?: string;
  /** Explanation depth: concise (default) or deep (elaborated) */
  detailLevel?: TeachDetailLevel;
}

export interface TeachOutput {
  /** The code snippet that was explained */
  selectedCode: string;
  /** Concise, pedagogical explanation of meaning and purpose */
  explanation: string;
  /** Key learning points / takeaways */
  keyPoints: string[];
  /** Optional short illustrative code example */
  example?: string;
  /** Optional common pitfall or misconception regarding this syntax */
  commonMistake?: string;
  /** Depth level of the generated explanation */
  detailLevel: TeachDetailLevel;
  /** Timestamp when explanation was generated */
  generatedAt: Date;
}

/**
 * Pedagogical Telemetry Event for Teach Me This interactions.
 * Note: Does NOT log raw source code; records only metadata for future knowledge modeling.
 */
export interface TeachEvent {
  userId: string;
  submissionId: string;
  language: SupportedLanguage;
  selectedCodeLength: number;
  detailLevel: TeachDetailLevel;
  createdAt: Date;
}
