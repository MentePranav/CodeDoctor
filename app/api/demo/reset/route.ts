import { NextResponse } from "next/server";
import { isDemoMode } from "@/config/demo";
import { resetDemoStore } from "@/server/repositories/demo";

export const dynamic = "force-dynamic";

export async function POST() {
  if (!isDemoMode()) {
    return NextResponse.json(
      {
        success: false,
        error: "Demo reset is only available when Demo Mode is active in non-production environments.",
        code: "FORBIDDEN",
      },
      { status: 403 }
    );
  }

  resetDemoStore();

  return NextResponse.json({
    success: true,
    message: "Demo state, submissions, progress, and mastery scores successfully reset.",
    timestamp: new Date().toISOString(),
  });
}
