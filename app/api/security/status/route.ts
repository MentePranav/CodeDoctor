import { NextResponse } from "next/server";
import { getSecurityCenterState } from "@/lib/security/status-registry";
import { sanitizeError } from "@/server/errors";

export const dynamic = "force-dynamic";

/**
 * GET /api/security/status
 *
 * Returns the transparent, real-time security posture of CodeDoctor,
 * including verified controls, verification levels, and explicit environment limitations.
 *
 * ZERO SECRETS POLICY: No API keys, JWTs, database URLs, or internal credentials are exposed.
 */
export async function GET() {
  try {
    const securityState = getSecurityCenterState();

    return NextResponse.json(
      {
        success: true,
        data: securityState,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error) {
    const { statusCode, body } = sanitizeError(error);
    return NextResponse.json(body, { status: statusCode });
  }
}
