import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { getRepositories } from "@/server/repositories";
import { HintService } from "@/server/services";
import { createHintProvider } from "@/lib/ai";
import { UnauthorizedError, sanitizeError } from "@/server/errors";
import { requestHintRequestSchema } from "@/lib/validation";
import { z } from "zod";

export const dynamic = "force-dynamic";

const getHintsQuerySchema = z.object({
  diagnosisId: z.string().uuid("Invalid diagnosis ID format"),
});

export async function GET(request: Request) {
  try {
    const authContext = await getAuthenticatedContext();
    if (!authContext || !authContext.userId) {
      throw new UnauthorizedError("Authentication required. Please log in.");
    }

    const { searchParams } = new URL(request.url);
    const diagnosisIdParam = searchParams.get("diagnosisId");

    const { diagnosisId } = getHintsQuerySchema.parse({
      diagnosisId: diagnosisIdParam,
    });

    const { hintRepo, diagnosisRepo, submissionRepo } = await getRepositories();
    const hintProvider = createHintProvider();

    const hintService = new HintService(
      hintRepo,
      diagnosisRepo,
      submissionRepo,
      hintProvider
    );

    const state = await hintService.getHintState(authContext, diagnosisId);

    return NextResponse.json({
      success: true,
      data: state,
    });
  } catch (error) {
    const { statusCode, body } = sanitizeError(error);
    return NextResponse.json(body, { status: statusCode });
  }
}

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

    const { diagnosisId, level } = requestHintRequestSchema.parse(body);

    const { hintRepo, diagnosisRepo, submissionRepo } = await getRepositories();
    const hintProvider = createHintProvider();

    const hintService = new HintService(
      hintRepo,
      diagnosisRepo,
      submissionRepo,
      hintProvider
    );


    const hint = await hintService.requestHint(authContext, diagnosisId, level);

    return NextResponse.json({
      success: true,
      data: { hint },
    });
  } catch (error) {
    const { statusCode, body } = sanitizeError(error);
    return NextResponse.json(body, { status: statusCode });
  }
}
