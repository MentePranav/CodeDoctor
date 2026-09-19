import type { Hint } from "@/types/hint";

export interface IHintRepository {
  /**
   * Retrieves all hints for a given diagnosis owned by the authenticated user,
   * sorted in ascending order of hint level.
   */
  findByDiagnosisId(diagnosisId: string, userId: string): Promise<Hint[]>;

  /**
   * Retrieves a specific hint level for a given diagnosis owned by the authenticated user.
   */
  findByDiagnosisAndLevel(
    diagnosisId: string,
    level: number,
    userId: string
  ): Promise<Hint | null>;

  /**
   * Persists a new hint row for the diagnosis.
   */
  create(hint: Omit<Hint, "id" | "createdAt">): Promise<Hint>;
}
