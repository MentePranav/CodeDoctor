import type { Diagnosis } from "@/types/diagnosis";
import type { Hint } from "@/types/hint";

export interface IDiagnosisRepository {
  findById(id: string, userId: string): Promise<Diagnosis | null>;
  findBySubmissionId(submissionId: string, userId: string): Promise<Diagnosis | null>;
  findAllByUser?(userId: string, limit?: number): Promise<Diagnosis[]>;
  create(diagnosis: Omit<Diagnosis, "id" | "createdAt">): Promise<Diagnosis>;
  createHints(hints: Array<Omit<Hint, "id" | "createdAt">>): Promise<Hint[]>;
  findHintsByDiagnosisId(diagnosisId: string, userId: string): Promise<Hint[]>;
}
