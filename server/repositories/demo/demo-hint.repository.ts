import type { IHintRepository } from "../hint.repository";
import type { Hint } from "@/types/hint";
import { demoStore } from "./demo-store";
import crypto from "crypto";

export class DemoHintRepository implements IHintRepository {
  async findByDiagnosisId(diagnosisId: string, userId: string): Promise<Hint[]> {
    return Array.from(demoStore.hints.values())
      .filter((h) => h.diagnosisId === diagnosisId && h.userId === userId)
      .sort((a, b) => a.hintLevel - b.hintLevel)
      .map((h) => ({ ...h }));
  }

  async findByDiagnosisAndLevel(
    diagnosisId: string,
    level: number,
    userId: string
  ): Promise<Hint | null> {
    for (const h of demoStore.hints.values()) {
      if (h.diagnosisId === diagnosisId && h.hintLevel === level && h.userId === userId) {
        return { ...h };
      }
    }
    return null;
  }

  async create(hint: Omit<Hint, "id" | "createdAt">): Promise<Hint> {
    const newHint: Hint = {
      ...hint,
      id: crypto.randomUUID(),
      createdAt: new Date(),
    };
    demoStore.hints.set(newHint.id, newHint);
    return { ...newHint };
  }
}
