import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import {
  SupabaseSubmissionRepository,
  SupabaseDiagnosisRepository,
} from "@/server/repositories/supabase";
import { DoctorService } from "@/server/services";
import { UnauthorizedError, sanitizeError } from "@/server/errors";
import { diagnoseRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    // 1. Authenticate user from session cookies
    const authContext = await getAuthenticatedContext();
    if (!authContext || !authContext.userId) {
      throw new UnauthorizedError("Authentication required. Please log in to request a diagnosis.");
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
    const { submissionId } = diagnoseRequestSchema.parse(body);

    // 4. Instantiate server repositories and doctor service
    const supabase = await createSupabaseServerClient();
    const submissionRepo = new SupabaseSubmissionRepository(supabase);
    const diagnosisRepo = new SupabaseDiagnosisRepository(supabase);
    const doctorService = new DoctorService(diagnosisRepo, submissionRepo);

    // 5. Run diagnosis workflow
    const diagnosis = await doctorService.getDiagnosisForSubmission(authContext, submissionId);

    return NextResponse.json({
      success: true,
      data: diagnosis,
    });
  } catch (error) {
    const { statusCode, body } = sanitizeError(error);
    return NextResponse.json(body, { status: statusCode });
  }
}
