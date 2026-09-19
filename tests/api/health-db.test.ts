import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "@/app/api/health/route";
import * as dbClient from "@/lib/db/client";

describe("Database Health Telemetry (/api/health)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("reports 'connected' when live database probe succeeds", async () => {
    vi.spyOn(dbClient, "checkDatabaseHealth").mockResolvedValue({
      isConfigured: true,
      status: "connected",
      latencyMs: 12,
    });

    const response = await GET();
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(body.app.status).toBe("healthy");
    expect(body.dependencies.database).toBe("connected");

    // Guarantee zero credential or connection string leakage
    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain("password");
    expect(serialized).not.toContain("postgres://");
    expect(serialized).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
  });

  it("accurately reports 'not_configured' when database environment variables are unset/placeholder", async () => {
    vi.spyOn(dbClient, "checkDatabaseHealth").mockResolvedValue({
      isConfigured: false,
      status: "not_configured",
    });

    const response = await GET();
    const body = await response.json();

    expect(body.app.status).toBe("healthy");
    expect(body.dependencies.database).toBe("not_configured");
  });
});
