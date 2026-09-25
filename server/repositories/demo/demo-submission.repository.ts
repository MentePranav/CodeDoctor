import type { ISubmissionRepository } from "../submission.repository";
import type { Submission } from "@/types/submission";
import { demoStore } from "./demo-store";
import crypto from "crypto";

export class DemoSubmissionRepository implements ISubmissionRepository {
  async findById(id: string, userId: string): Promise<Submission | null> {
    const submission = demoStore.submissions.get(id);
    if (!submission) return null;
    // Strict user isolation
    if (submission.userId !== userId) return null;
    return { ...submission };
  }

  async findByUserId(userId: string, limit = 20, offset = 0): Promise<Submission[]> {
    const userSubmissions = Array.from(demoStore.submissions.values())
      .filter((s) => s.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(offset, offset + limit);

    return userSubmissions.map((s) => ({ ...s }));
  }

  async create(submission: Omit<Submission, "id" | "createdAt">): Promise<Submission> {
    const newSubmission: Submission = {
      ...submission,
      id: crypto.randomUUID(),
      createdAt: new Date(),
    };
    demoStore.submissions.set(newSubmission.id, newSubmission);
    return { ...newSubmission };
  }

  async updateExecutionResult(
    id: string,
    userId: string,
    result: {
      executionStatus: Submission["executionStatus"];
      stdout: string | null;
      stderr: string | null;
      exitCode: number | null;
      executionDurationMs: number | null;
      memoryUsageKb: number | null;
    }
  ): Promise<Submission> {
    const existing = demoStore.submissions.get(id);
    if (!existing || existing.userId !== userId) {
      throw new Error(`Submission ${id} not found or access denied`);
    }

    const updated: Submission = {
      ...existing,
      executionStatus: result.executionStatus,
      stdout: result.stdout,
      stderr: result.stderr,
      exitCode: result.exitCode,
      executionDurationMs: result.executionDurationMs,
      memoryUsageKb: result.memoryUsageKb,
    };

    demoStore.submissions.set(id, updated);
    return { ...updated };
  }
}
