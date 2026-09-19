import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import {
  SupabaseSubmissionRepository,
  SupabaseDiagnosisRepository,
} from "@/server/repositories/supabase";
import { TeachService } from "@/server/services";
import { createTeachProvider } from "@/lib/ai";
import { UnauthorizedError, sanitizeError } from "@/server/errors";
import { teachRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    // 1. Authenticate user from session cookies
    const authContext = await getAuthenticatedContext();
    if (!authContext || !authContext.userId) {
      throw new UnauthorizedError(
        "Authentication required. Please log in to use Teach Me This."
      );
    }

    // 2. Parse request JSON payload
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

    // 3. Validate request schema
    const validatedRequest = teachRequestSchema.parse(body);

    // 4. Instantiate server repositories, AI provider, and TeachService
    const supabase = await createSupabaseServerClient();
    const submissionRepo = new SupabaseSubmissionRepository(supabase);
    const diagnosisRepo = new SupabaseDiagnosisRepository(supabase);
    const teachProvider = createTeachProvider();
    const teachService = new TeachService(
      submissionRepo,
      diagnosisRepo,
      teachProvider
    );

    // 5. Run Teach Me This explanation workflow
    const output = await teachService.explainCode(authContext, validatedRequest);

    return NextResponse.json({
      success: true,
      data: output,
    });
  } catch (error) {
    const { statusCode, body } = sanitizeError(error);
    return NextResponse.json(body, { status: statusCode });
  }
}
