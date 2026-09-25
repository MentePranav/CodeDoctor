import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { getRepositories } from "@/server/repositories";
import { StudentKnowledgeService } from "@/server/services";
import { AppError, UnauthorizedError, sanitizeError } from "@/server/errors";
import { recordLearningEventSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    // 1. Authenticate user from session
    const authContext = await getAuthenticatedContext();
    if (!authContext || !authContext.userId) {
      throw new UnauthorizedError(
        "Authentication required. Please log in to record learning events."
      );
    }

    // 2. Parse request JSON
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_JSON",
            message: "Invalid JSON payload in request body.",
          },
        },
        { status: 400 }
      );
    }

    // 3. Security Defense: Forbid client-supplied mastery or spoofed metrics
    if (
      "mastery" in body ||
      "masteryScore" in body ||
      "independentSuccess" in body ||
      "isIndependentSuccess" in body ||
      "confidence" in body
    ) {
      throw new AppError(
        "Client-supplied mastery or independence flags are forbidden. Mastery is strictly calculated server-side from verified evidence.",
        400,
        "CLIENT_CONTROLLED_MASTERY_FORBIDDEN"
      );
    }

    // 4. Validate schema
    const validatedInput = recordLearningEventSchema.parse(body);

    // 5. Instantiate repositories and service
    const {
      masteryRepo,
      learningEventRepo,
      topicRepo,
      hintRepo,
      submissionRepo,
    } = await getRepositories();

    const knowledgeService = new StudentKnowledgeService(
      masteryRepo,
      learningEventRepo,
      topicRepo,
      hintRepo,
      submissionRepo
    );


    // 6. Record learning event and deterministically recalculate mastery
    const updatedMastery = await knowledgeService.recordLearningEvent(
      authContext,
      validatedInput
    );

    return NextResponse.json({
      success: true,
      data: updatedMastery,
      message: "Learning event recorded and topic mastery updated successfully.",
    });
  } catch (error) {
    const { statusCode, body } = sanitizeError(error);
    return NextResponse.json(body, { status: statusCode });
  }
}
