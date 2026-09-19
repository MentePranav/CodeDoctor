import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import {
  SupabaseSubmissionRepository,
  SupabaseDiagnosisRepository,
  SupabaseHintRepository,
} from "@/server/repositories/supabase";
import { HintService } from "@/server/services";
import { createHintProvider } from "@/lib/ai";
import { UnauthorizedError, sanitizeError } from "@/server/errors";
import { revealSolutionRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const authContext = await getAuthenticatedContext();
    if (!authContext || !authContext.userId) {
      throw new UnauthorizedError("Authentication required. Please log in.");
    }

    let body: unknown;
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

    const { diagnosisId } = revealSolutionRequestSchema.parse(body);

    const supabase = await createSupabaseServerClient();
    const hintRepo = new SupabaseHintRepository(supabase);
    const diagnosisRepo = new SupabaseDiagnosisRepository(supabase);
    const submissionRepo = new SupabaseSubmissionRepository(supabase);
    const hintProvider = createHintProvider();

    const hintService = new HintService(
      hintRepo,
      diagnosisRepo,
      submissionRepo,
      hintProvider
    );

    const solution = await hintService.revealSolution(authContext, diagnosisId);

    return NextResponse.json({
      success: true,
      data: { solution },
    });
  } catch (error) {
    const { statusCode, body } = sanitizeError(error);
    return NextResponse.json(body, { status: statusCode });
  }
}
