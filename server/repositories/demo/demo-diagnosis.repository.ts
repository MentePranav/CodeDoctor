import type { IDiagnosisRepository } from "../diagnosis.repository";
import type { Diagnosis } from "@/types/diagnosis";
import type { Hint } from "@/types/hint";
import { demoStore } from "./demo-store";
import crypto from "crypto";

export class DemoDiagnosisRepository implements IDiagnosisRepository {
  async findById(id: string, userId: string): Promise<Diagnosis | null> {
    const diagnosis = demoStore.diagnoses.get(id);
    if (!diagnosis) return null;
    if (diagnosis.userId !== userId) return null;
    return { ...diagnosis };
  }

  async findBySubmissionId(submissionId: string, userId: string): Promise<Diagnosis | null> {
    for (const d of demoStore.diagnoses.values()) {
      if (d.submissionId === submissionId && d.userId === userId) {
        return { ...d };
      }
    }
    return null;
  }

  async findAllByUser(userId: string, limit = 50): Promise<Diagnosis[]> {
    return Array.from(demoStore.diagnoses.values())
      .filter((d) => d.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit)
      .map((d) => ({ ...d }));
  }

  async create(diagnosis: Omit<Diagnosis, "id" | "createdAt">): Promise<Diagnosis> {
    const newDiagnosis: Diagnosis = {
      ...diagnosis,
      id: crypto.randomUUID(),
      createdAt: new Date(),
    };
    demoStore.diagnoses.set(newDiagnosis.id, newDiagnosis);
    return { ...newDiagnosis };
  }

  async createHints(hints: Array<Omit<Hint, "id" | "createdAt">>): Promise<Hint[]> {
    const createdHints: Hint[] = [];
    for (const h of hints) {
      const newHint: Hint = {
        ...h,
        id: crypto.randomUUID(),
        createdAt: new Date(),
      };
      demoStore.hints.set(newHint.id, newHint);
      createdHints.push({ ...newHint });
    }
    return createdHints;
  }

  async findHintsByDiagnosisId(diagnosisId: string, userId: string): Promise<Hint[]> {
    return Array.from(demoStore.hints.values())
      .filter((h) => h.diagnosisId === diagnosisId && h.userId === userId)
      .sort((a, b) => a.hintLevel - b.hintLevel)
      .map((h) => ({ ...h }));
  }
}
