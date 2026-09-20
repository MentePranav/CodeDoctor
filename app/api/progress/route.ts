import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import {
  SupabaseDiagnosisRepository,
  SupabaseLearningEventRepository,
  SupabaseMasteryRepository,
  SupabaseSubmissionRepository,
  SupabaseTopicRepository,
} from "@/server/repositories/supabase";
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
    const supabase = await createSupabaseServerClient();
    const learningEventRepo = new SupabaseLearningEventRepository(supabase);
    const diagnosisRepo = new SupabaseDiagnosisRepository(supabase);
    const submissionRepo = new SupabaseSubmissionRepository(supabase);
    const masteryRepo = new SupabaseMasteryRepository(supabase);
    const topicRepo = new SupabaseTopicRepository(supabase);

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
