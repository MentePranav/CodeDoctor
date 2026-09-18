import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/lib/db/client";
import { APP_CONFIG } from "@/config/constants";

export const dynamic = "force-dynamic";

export async function GET() {
  const dbHealth = await checkDatabaseHealth();

  const responseBody = {
    status: "ok",
    app: {
      name: APP_CONFIG.name,
      version: APP_CONFIG.version,
      status: "healthy",
    },
    dependencies: {
      database: dbHealth.status,
    },
    timestamp: new Date().toISOString(),
  };

  return NextResponse.json(responseBody, {
    status: 200,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}
