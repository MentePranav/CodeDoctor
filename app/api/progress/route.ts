import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { getRepositories } from "@/server/repositories";
import { ProgressTrackingService } from "@/server/services";
import { UnauthorizedError, sanitizeError } from "@/server/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // 1. Authenticate user strictly from session cookies
    const authContext = await getAuthenticatedContext();
    if (!authContext || !authContext.userId) {
      throw new UnauthorizedError(
        "Authentication required. Please log in to view your progress and learning analytics."
      );
    }

    // 2. Instantiate server repositories and services
    const {
      learningEventRepo,
      diagnosisRepo,
      submissionRepo,
      masteryRepo,
      topicRepo,
    } = await getRepositories();

    const progressService = new ProgressTrackingService(
      learningEventRepo,
      diagnosisRepo,
      submissionRepo,
      masteryRepo,
      topicRepo
    );


    // 3. Compute deterministic progress analytics strictly for authenticated user
    const analytics = await progressService.getProgressAnalytics(authContext);

    return NextResponse.json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    const { statusCode, body } = sanitizeError(error);
    return NextResponse.json(body, { status: statusCode });
  }
}
